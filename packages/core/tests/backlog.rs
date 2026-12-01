//! Guards for the two places that are still hand-written: the note on a row
//! without a provider, and the backlog itself. Everything else about the
//! inventory is derived from the provider tables, so a test here is the only
//! way these can drift apart unnoticed.

use std::collections::HashSet;
use std::path::{Path, PathBuf};

use namecada_core::{live_providers, Manifest, Presets};

fn repo_path(relative: &str) -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .join(relative)
}

fn inventory() -> (Manifest, HashSet<String>) {
    let manifest = Manifest::load(repo_path("fixtures/sources.json")).expect("manifest");
    let providers = live_providers(&manifest).expect("providers");
    let checked: HashSet<String> = providers
        .iter()
        .map(|provider| provider.id().to_string())
        .collect();
    (manifest, checked)
}

/// "not checked" must say why, and a row that gained a provider must drop the
/// stale reason, so the note always describes the current state.
#[test]
fn deferred_rows_explain_themselves() {
    let (manifest, checked) = inventory();
    for source in &manifest.sources {
        let note = source.note.as_deref().unwrap_or("").trim();
        if checked.contains(&source.id) {
            assert!(
                note.is_empty(),
                "{} has a provider but still carries note {:?}",
                source.id,
                note
            );
        } else {
            assert!(
                !note.is_empty(),
                "{} has no provider and no note, so the UI cannot say why",
                source.id
            );
        }
    }
}

/// A provider whose id is not a manifest row would build fine and then never
/// render, which is exactly the kind of typo the spec tables invite.
#[test]
fn every_provider_has_a_row() {
    let (manifest, checked) = inventory();
    let ids: HashSet<&str> = manifest
        .sources
        .iter()
        .map(|source| source.id.as_str())
        .collect();
    for id in &checked {
        assert!(
            ids.contains(id.as_str()),
            "provider {:?} has no row in fixtures/sources.json",
            id
        );
    }
}

/// A preset names source ids by hand, so a renamed or dropped row would
/// otherwise leave an id that no longer exists. The row need not have a
/// provider: the picker lists every source, and the status says whether it was
/// checked.
#[test]
fn presets_only_name_known_rows() {
    let (manifest, _) = inventory();
    let presets = Presets::embedded().expect("presets");
    let known: HashSet<String> = manifest.sources.iter().map(|s| s.id.clone()).collect();
    presets.validate(&known).expect("presets are valid");
}

/// The backlog is hand-written and was updated in place long enough that nine
/// platforms ended up listed twice, once as checked and once as deferred.
#[test]
fn backlog_lists_each_platform_once() {
    let text = std::fs::read_to_string(repo_path("docs/platforms.md")).expect("docs/platforms.md");
    let mut seen = HashSet::new();
    for line in text.lines() {
        let rest = line
            .strip_prefix("- [x] ")
            .or_else(|| line.strip_prefix("- [ ] "));
        let Some(rest) = rest else { continue };
        let Some((name, _)) = rest.split_once(" — ") else {
            continue;
        };
        let key = name.trim().to_lowercase();
        assert!(
            seen.insert(key),
            "platform {:?} is listed more than once in docs/platforms.md",
            name.trim()
        );
    }
}
