use namecada_core::events::{self, DoneEvent, ManifestEvent, ResultEvent};
use namecada_core::{Engine, Manifest, MemoryCache, Presets, DEFAULT_PRESET};
use serde::Serialize;
use serde_json::Value;
use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tauri::ipc::Channel;
#[cfg(target_os = "android")]
use tauri::plugin::PluginHandle;
use tauri::plugin::{Builder as PluginBuilder, TauriPlugin};
use tauri::{Manager, State};

/// SCAN_BUDGET lets the scan outlive any single request bound; the desktop
/// keeps the channel open until it resolves or this safety stop trips.
const SCAN_BUDGET: Duration = Duration::from_secs(24 * 60 * 60);

/// ANDROID_PACKAGE is the identifier the Android plugin is registered under;
/// the Kotlin side lives in the app module, next to MainActivity.
#[cfg(target_os = "android")]
const ANDROID_PACKAGE: &str = "com.namecada.app";

/// ThemeBridge carries the handle used to repaint the strip above the inset
/// WebView when the app's own theme changes, since the web view cannot reach
/// the window background.
#[cfg(target_os = "android")]
struct ThemeBridge<R: tauri::Runtime>(PluginHandle<R>);

fn theme_bridge<R: tauri::Runtime>() -> TauriPlugin<R> {
    PluginBuilder::new("theme")
        .setup(|app, api| {
            #[cfg(target_os = "android")]
            {
                app.manage(ThemeBridge(
                    api.register_android_plugin(ANDROID_PACKAGE, "ThemePlugin")?,
                ));
            }
            #[cfg(not(target_os = "android"))]
            let _ = (app, api);
            Ok(())
        })
        .build()
}

/// set_theme repaints the native window background to the page background, so
/// the status bar strip follows the app's theme rather than the system one.
#[tauri::command]
fn set_theme(app: tauri::AppHandle, dark: bool) -> Result<(), String> {
    #[cfg(target_os = "android")]
    {
        app.state::<ThemeBridge<tauri::Wry>>()
            .0
            .run_mobile_plugin("setBackground", serde_json::json!({ "dark": dark }))
            .map_err(|err| err.to_string())
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, dark);
        Ok(())
    }
}

/// AppState is built once at startup: the registry, which ids have a provider,
/// the default source set, and a base engine whose cache the per-request
/// selections share.
struct AppState {
    manifest: Manifest,
    checked: HashSet<String>,
    defaults: HashSet<String>,
    base: Engine,
    cache: Arc<MemoryCache>,
    cache_path: PathBuf,
}

/// check streams the same three events as the NDJSON server: the manifest, one
/// result per source, then done. Running the scan off the IPC thread keeps the
/// window responsive while slow sources resolve.
///
/// The desktop scans one label on one device, so it streams the whole scan over
/// the one channel instead of paging it: there is nothing to resume, and the
/// page never has to poll. `scan`/`cursor` stay in the signature so the shared
/// client can call the same shape as the HTTP transport; they are unused here.
#[tauri::command]
async fn check(
    label: String,
    scan: Option<String>,
    cursor: Option<usize>,
    sources: Option<Vec<String>>,
    on_event: Channel<Value>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    // The shared client sends these for the HTTP transport; this command
    // streams the whole scan, so there is no page to resume.
    let _ = (scan, cursor);
    let label = label.trim().to_string();
    if label.is_empty() {
        return Err("invalid label".to_string());
    }

    // An explicit list wins over the default set; an empty list means the user
    // deselected everything. Sources the app cannot check stay selected (the
    // report says "not checked") but start no provider.
    let defaults = state.defaults.clone();
    let selected: HashSet<String> = match sources {
        Some(ids) => {
            let known: HashSet<&str> = state
                .manifest
                .sources
                .iter()
                .map(|s| s.id.as_str())
                .collect();
            ids.into_iter()
                .filter(|id| known.contains(id.as_str()))
                .collect()
        }
        None => state.defaults.clone(),
    };

    let manifest = state.manifest.clone();
    let checked = state.checked.clone();
    let engine = Arc::new(state.base.select(&selected));
    let cache = Arc::clone(&state.cache);
    let cache_path = state.cache_path.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let sources = events::source_events(&manifest, &checked, &selected, &label);
        let mut defaults: Vec<String> = defaults.into_iter().collect();
        defaults.sort();
        if send(&on_event, &ManifestEvent::new(&label, sources, defaults)).is_err() {
            return;
        }
        for result in engine.scan_with_deadline(&label, SCAN_BUDGET) {
            if send(&on_event, &ResultEvent::new(&result)).is_err() {
                return;
            }
        }
        // Persist before the done event so a relaunch starts with these
        // verdicts; a failed write leaves the in-memory cache intact.
        let _ = cache.save(&cache_path);
        let _ = send(&on_event, &DoneEvent::default());
    })
    .await
    .map_err(|err| err.to_string())
}

fn send<T: Serialize>(channel: &Channel<Value>, event: &T) -> Result<(), ()> {
    let value = serde_json::to_value(event).map_err(|_| ())?;
    channel.send(value).map_err(|_| ())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let manifest = Manifest::embedded().expect("embedded registry");
    manifest.validate().expect("embedded registry is valid");
    let providers = namecada_core::live_providers(&manifest).expect("live providers");
    let checked: HashSet<String> = providers
        .iter()
        .map(|provider| provider.id().to_string())
        .collect();
    let presets = Presets::embedded().expect("embedded presets");
    let known: HashSet<String> = manifest.sources.iter().map(|s| s.id.clone()).collect();
    presets
        .validate(&known)
        .expect("embedded presets are valid");
    let defaults = presets.ids(DEFAULT_PRESET, &checked);
    let base = Engine::new(providers);

    tauri::Builder::default()
        // External links open in the system browser. The plugin also injects the
        // click handler that turns `<a target="_blank">` into that call, so the
        // web build keeps plain anchors and native new-tab behaviour.
        .plugin(tauri_plugin_opener::init())
        .plugin(theme_bridge())
        .setup(move |app| {
            let cache_path = app.path().app_data_dir()?.join("cache.json");
            let cache = Arc::new(MemoryCache::load(&cache_path));
            // Drop verdicts for sources that no longer ship.
            cache.retain_providers(|id| checked.contains(id));
            let base = base.with_cache(Arc::clone(&cache));
            app.manage(AppState {
                manifest,
                checked,
                defaults,
                base,
                cache,
                cache_path,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![check, set_theme])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
