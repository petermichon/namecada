//! Curated scan presets: the source sets a scan can cover.
//!
//! The catalogue grows, so a single scan cannot keep checking everything. A
//! preset is an explicit list of source ids, which keeps the default cheap and
//! reviewable; `all` is the implicit preset that covers every provider.

use std::collections::HashSet;

use serde::Deserialize;

use crate::provider::Error;

/// ALL is the preset id that means "every provider".
pub const ALL: &str = "all";

/// DEFAULT is the preset a scan uses when the caller sends no explicit list.
pub const DEFAULT: &str = "essentials";

/// Preset is one named set of source ids.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Preset {
    pub id: String,
    pub name: String,
    pub sources: Vec<String>,
}

/// Presets is the curated file compiled into the binary.
#[derive(Debug, Clone, Deserialize)]
pub struct Presets {
    pub presets: Vec<Preset>,
}

const EMBEDDED_PRESETS: &str = include_str!("../../../fixtures/presets.json");

impl Presets {
    pub fn embedded() -> Result<Self, Error> {
        Ok(serde_json::from_str(EMBEDDED_PRESETS)?)
    }

    pub fn get(&self, id: &str) -> Option<&Preset> {
        self.presets.iter().find(|preset| preset.id == id)
    }

    /// ids resolves a preset id to the source ids it selects. An unknown id
    /// selects nothing rather than everything, so a typo cannot start a scan of
    /// the whole catalogue.
    pub fn ids(&self, id: &str, checked: &HashSet<String>) -> HashSet<String> {
        if id == ALL {
            return checked.clone();
        }
        match self.get(id) {
            Some(preset) => preset.sources.iter().cloned().collect(),
            None => HashSet::new(),
        }
    }

    /// validate rejects a preset that names a source the manifest does not
    /// have. The source need not have a provider: the picker lists every source
    /// and the status says whether it was checked, so a default may name a
    /// source the app cannot fetch.
    pub fn validate(&self, known: &HashSet<String>) -> Result<(), Error> {
        let mut seen = HashSet::new();
        for preset in &self.presets {
            if !seen.insert(preset.id.as_str()) {
                return Err(Error::Invalid(format!(
                    "duplicate preset id {:?}",
                    preset.id
                )));
            }
            for id in &preset.sources {
                if !known.contains(id) {
                    return Err(Error::Invalid(format!(
                        "preset {:?} names {:?}, which is not in the manifest",
                        preset.id, id
                    )));
                }
            }
        }
        Ok(())
    }
}
