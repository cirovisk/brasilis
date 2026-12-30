const MODULE_ID = "brasilis";

const PACK_NAMES = [
  "ancestries-and-heritages",
  "class-options",
  "feats",
  "spells",
  "deities"
];

/**
 * Aliases between Remaster and Legacy PF2e spell names so deity granted spells
 * resolve cleanly across PF2e versions.
 */
const SPELL_ALIASES = {
  "sure strike": ["true strike"],
  "blazing bolt": ["scorching ray"],
  "quandary": ["maze"],
  "translate": ["comprehend language"],
  "planar palace": ["magnificent mansion"],
  "veil of privacy": ["nondetection"],
  "hidden mind": ["mind blank"],
  "entangling flora": ["entangle"],
  "mirage": ["hallucinatory terrain"],
  "nature's pathway": ["tree stride"],
  "rewrite memory": ["modify memory"],
  "never mind": ["feeblemind"],
  "desiccate": ["horrid wilting"],
  "translocate": ["dimension door"],
  "force barrage": ["magic missile"],
  "laughing fit": ["hideous laughter"],
  "uncontrollable dance": ["irresistible dance"],
  "freeze time": ["time stop"],
  "howling blizzard": ["cone of cold"],
  "falling stars": ["meteor swarm"]
};

const DOMAIN_ALIASES = {
  void: ["void", "nothingness"],
  repose: ["repose", "sleep", "death"]
};

const WEAPON_ALIASES = {
  jaws: ["jaws", "unarmed"],
  claw: ["claw", "unarmed"]
};

function slugify(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeName(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[’']/g, "'");
}

/**
 * Fallback trait registration in case PF2e's module homebrew loader ran earlier
 * or a world runs an older PF2e patch. Primary registration lives in module.json
 * under flags.brasilis["pf2e-homebrew"].
 */
function registerBrasilisTraits() {
  if (!CONFIG.PF2E) return;

  const traitMaps = [
    "ancestryTraits",
    "featTraits",
    "actionTraits",
    "creatureTraits",
    "spellTraits",
    "ancestryItemTraits"
  ];

  for (const mapKey of traitMaps) {
    const map = CONFIG.PF2E[mapKey];
    if (map && typeof map === "object" && !Object.prototype.hasOwnProperty.call(map, "dustbound")) {
      map.dustbound = "Dustbound";
    }
  }
}

/**
 * Ensure all Brasilis packs and the "Brasilis" publication source are enabled
 * in PF2e's Compendium Browser so homebrew options show up immediately during
 * character creation and feat/spell browsing.
 */
async function ensureCompendiumBrowserEnabled() {
  if (!game.user.isGM || game.system.id !== "pf2e") return;
  const browser = game.pf2e?.compendiumBrowser;
  if (!browser) return;

  try {
    let browserChanged = false;

    const packSettings = foundry.utils.deepClone(game.settings.get("pf2e", "compendiumBrowserPacks") ?? {});
    for (const tabData of Object.values(packSettings)) {
      if (!tabData || typeof tabData !== "object") continue;
      for (const [collection, info] of Object.entries(tabData)) {
        if (collection.startsWith(`${MODULE_ID}.`) && info && info.load === false) {
          info.load = true;
          browserChanged = true;
        }
      }
    }
    if (browserChanged) {
      await game.settings.set("pf2e", "compendiumBrowserPacks", packSettings);
    }

    const sourceSettings = foundry.utils.deepClone(game.settings.get("pf2e", "compendiumBrowserSources") ?? {});
    if (sourceSettings.sources && Object.keys(sourceSettings.sources).length > 0) {
      if (!sourceSettings.sources.brasilis || sourceSettings.sources.brasilis.load === false) {
        sourceSettings.sources.brasilis = { load: true, name: "Brasilis" };
        await game.settings.set("pf2e", "compendiumBrowserSources", sourceSettings);
        browserChanged = true;
      }
    }

    if (typeof browser.initCompendiumList === "function") {
      browser.initCompendiumList();
    }
    if (browserChanged && typeof browser.resetInitializedTabs === "function") {
      await browser.resetInitializedTabs();
    }
  } catch (err) {
    console.warn(`[${MODULE_ID}] Could not auto-enable Compendium Browser settings:`, err);
  }
}

async function buildPackLookup(packId) {
  const pack = game.packs.get(packId);
  const bySlug = new Map();
  const byName = new Map();

  if (!pack) {
    console.warn(`[${MODULE_ID}] Compendium "${packId}" not found.`);
    return { bySlug, byName };
  }

  const index = await pack.getIndex({ fields: ["system.slug"] });
  for (const entry of index) {
    const uuid = entry.uuid || `Compendium.${packId}.Item.${entry._id}`;
    if (entry.name) byName.set(normalizeName(entry.name), uuid);
    const slug = entry.system?.slug || slugify(entry.name);
    if (slug) bySlug.set(slug, uuid);
  }

  return { bySlug, byName };
}

function resolveSpellUuid(spellName, lookup) {
  const norm = normalizeName(spellName);
  const candidates = [norm, ...(SPELL_ALIASES[norm] ?? [])];

  for (const candidate of candidates) {
    if (lookup.byName.has(candidate)) return lookup.byName.get(candidate);
    const slug = slugify(candidate);
    if (lookup.bySlug.has(slug)) return lookup.bySlug.get(slug);
  }
  return null;
}

function filterValidDomains(list) {
  const validMap = CONFIG.PF2E?.deityDomains;
  if (!validMap) return [...list];

  const resolved = [];
  for (const raw of list) {
    const candidates = DOMAIN_ALIASES[raw] ?? [raw];
    const match = candidates.find((c) => Object.prototype.hasOwnProperty.call(validMap, c));
    if (match && !resolved.includes(match)) {
      resolved.push(match);
    } else if (!match) {
      console.warn(`[${MODULE_ID}] Domain slug "${raw}" not present in CONFIG.PF2E.deityDomains; skipping.`);
    }
  }
  return resolved;
}

function filterValidWeapons(list) {
  const validMap = CONFIG.PF2E?.baseWeaponTypes;
  if (!validMap) return [...list];

  const resolved = [];
  for (const raw of list) {
    const candidates = WEAPON_ALIASES[raw] ?? [raw];
    const match = candidates.find((c) => Object.prototype.hasOwnProperty.call(validMap, c));
    if (match && !resolved.includes(match)) {
      resolved.push(match);
    }
  }
  return resolved.length > 0 ? resolved : [...list];
}

async function detectDeitySkillIsArray() {
  try {
    const pack = game.packs.get("pf2e.deities");
    if (!pack) return true;
    const index = await pack.getIndex();
    const first = index.contents?.[0] ?? [...index][0];
    if (!first) return true;
    const doc = await pack.getDocument(first._id);
    if (doc?.system && "skill" in doc.system) {
      return Array.isArray(doc.system.skill);
    }
  } catch (err) {
    console.warn(`[${MODULE_ID}] Could not inspect pf2e.deities schema; defaulting to array.`, err);
  }
  return true;
}

async function withUnlockedPack(pack, fn) {
  const wasLocked = pack.locked;
  if (wasLocked) {
    await pack.configure({ locked: false });
  }
  try {
    return await fn(pack);
  } finally {
    if (wasLocked) {
      await pack.configure({ locked: true });
    }
  }
}

/**
 * Resolve live PF2e system compendium UUIDs (GrantItem feats/features and all 99 deity spells)
 * directly inside the Brasilis compendiums so every link matches the user's installed PF2e version.
 */
export async function syncCompendiums({ silent = false } = {}) {
  if (!game.user.isGM) {
    if (!silent) ui.notifications?.warn("Apenas o Mestre (GM) pode sincronizar os compêndios de Brasilis.");
    return { updated: 0 };
  }
  if (game.system.id !== "pf2e") {
    if (!silent) ui.notifications?.error("O módulo Brasilis requer o sistema Pathfinder 2e (pf2e).");
    return { updated: 0 };
  }

  const [spellLookup, featLookup, ancFeatureLookup, deitySkillIsArray] = await Promise.all([
    buildPackLookup("pf2e.spells-srd"),
    buildPackLookup("pf2e.feats-srd"),
    buildPackLookup("pf2e.ancestryfeatures"),
    detectDeitySkillIsArray()
  ]);

  const packLookups = new Map([
    ["pf2e.spells-srd", spellLookup],
    ["pf2e.feats-srd", featLookup],
    ["pf2e.ancestryfeatures", ancFeatureLookup]
  ]);

  let updatedCount = 0;

  for (const packShortName of PACK_NAMES) {
    const pack = game.packs.get(`${MODULE_ID}.${packShortName}`);
    if (!pack) continue;

    const docs = await pack.getDocuments();
    const pendingUpdates = [];

    for (const doc of docs) {
      const bFlags = doc.flags?.[MODULE_ID] ?? {};
      const patch = { _id: doc.id };
      let changed = false;

      // 1. Remove any deprecated dynamic GrantItem rules and resolve pending GrantItem rules
      const hasRemovals = Array.isArray(bFlags.removeGrants) && bFlags.removeGrants.length > 0;
      const hasPending = Array.isArray(bFlags.pendingGrants) && bFlags.pendingGrants.length > 0;
      if (hasRemovals || hasPending) {
        const currentRules = foundry.utils.deepClone(doc.system.rules ?? []);
        let rulesChanged = false;

        if (hasRemovals) {
          const toRemove = new Set(bFlags.removeGrants);
          for (let i = currentRules.length - 1; i >= 0; i--) {
            if (currentRules[i].key === "GrantItem" && toRemove.has(currentRules[i].flag)) {
              currentRules.splice(i, 1);
              rulesChanged = true;
            }
          }
        }

        for (const grant of bFlags.pendingGrants ?? []) {
          const targetPack = grant.pack || "pf2e.feats-srd";
          if (!packLookups.has(targetPack)) {
            packLookups.set(targetPack, await buildPackLookup(targetPack));
          }
          const lookup = packLookups.get(targetPack);
          const resolvedUuid = lookup?.bySlug.get(grant.slug) ?? lookup?.byName.get(normalizeName(grant.slug)) ?? null;

          if (!resolvedUuid) {
            if (!grant.optional) {
              console.warn(`[${MODULE_ID}] Could not resolve ${targetPack}:${grant.slug} for "${doc.name}".`);
            }
            continue;
          }

          const grantFlag = `brasilisGrant_${grant.slug}`;
          const existingIdx = currentRules.findIndex(
            (r) => r.key === "GrantItem" && (r.uuid === resolvedUuid || r.flag === grantFlag)
          );
          const ruleObj = {
            key: "GrantItem",
            uuid: resolvedUuid,
            flag: grantFlag
          };
          if (Array.isArray(grant.predicate) && grant.predicate.length > 0) {
            ruleObj.predicate = grant.predicate;
          }

          if (existingIdx >= 0) {
            if (currentRules[existingIdx].uuid !== resolvedUuid) {
              currentRules[existingIdx] = ruleObj;
              rulesChanged = true;
            }
          } else {
            currentRules.push(ruleObj);
            rulesChanged = true;
          }
        }

        if (rulesChanged) {
          patch["system.rules"] = currentRules;
          changed = true;
        }
      }

      // 2. Resolve Deity spells, domains, weapons, and skill shape
      if (doc.type === "deity" && bFlags.grantedSpells) {
        const resolvedSpells = {};
        const missing = [];

        for (const [rank, spellName] of Object.entries(bFlags.grantedSpells)) {
          const uuid = resolveSpellUuid(spellName, spellLookup);
          if (uuid) {
            resolvedSpells[String(rank)] = uuid;
          } else {
            missing.push(`${rank}: ${spellName}`);
          }
        }

        if (missing.length > 0) {
          console.warn(`[${MODULE_ID}] Missing PF2e spells for deity ${doc.name}:`, missing);
        }

        patch["system.spells"] = resolvedSpells;

        if (bFlags.rawDomains) {
          patch["system.domains"] = {
            primary: filterValidDomains(bFlags.rawDomains.primary ?? []),
            alternate: filterValidDomains(bFlags.rawDomains.alternate ?? [])
          };
        }
        if (bFlags.rawWeapons) {
          patch["system.weapons"] = filterValidWeapons(bFlags.rawWeapons);
        }
        if (!deitySkillIsArray && Array.isArray(doc.system.skill)) {
          patch["system.skill"] = doc.system.skill[0] ?? null;
        }

        changed = true;
      }

      if (changed) {
        pendingUpdates.push(patch);
      }
    }

    if (pendingUpdates.length > 0) {
      await withUnlockedPack(pack, async (unlocked) => {
        await Item.updateDocuments(pendingUpdates, { pack: unlocked.collection });
      });
      updatedCount += pendingUpdates.length;
    }
  }

  await ensureCompendiumBrowserEnabled();

  const modVersion = game.modules.get(MODULE_ID)?.version ?? "1.1.0";
  const sysVersion = game.system.version ?? "";
  await game.settings.set(MODULE_ID, "syncedSignature", `${modVersion}::${sysVersion}`);

  if (!silent) {
    ui.notifications?.info(
      `Brasilis: compêndios sincronizados com o PF2e (${updatedCount} itens atualizados com UUIDs oficiais).`
    );
  }

  return { updated: updatedCount };
}

/**
 * Rebuild all 5 Brasilis compendiums cleanly from modules/brasilis/data/*.json
 * and re-run live PF2e UUID synchronization.
 */
export async function rebuildCompendiums({ silent = false } = {}) {
  if (!game.user.isGM) {
    if (!silent) ui.notifications?.warn("Apenas o Mestre (GM) pode reconstruir os compêndios de Brasilis.");
    return;
  }

  for (const packShortName of PACK_NAMES) {
    const pack = game.packs.get(`${MODULE_ID}.${packShortName}`);
    if (!pack) continue;

    const response = await fetch(`modules/${MODULE_ID}/data/${packShortName}.json`);
    if (!response.ok) {
      console.error(`[${MODULE_ID}] Failed to load data/${packShortName}.json (HTTP ${response.status})`);
      continue;
    }
    const payload = await response.json();

    await withUnlockedPack(pack, async (unlocked) => {
      const existingDocs = await unlocked.getDocuments();
      if (existingDocs.length > 0) {
        await Item.deleteDocuments(existingDocs.map((d) => d.id), { pack: unlocked.collection });
      }
      const existingFolders = [...unlocked.folders];
      if (existingFolders.length > 0) {
        await Folder.deleteDocuments(existingFolders.map((f) => f.id), { pack: unlocked.collection });
      }

      if (Array.isArray(payload.folders) && payload.folders.length > 0) {
        await Folder.createDocuments(payload.folders, { pack: unlocked.collection, keepId: true });
      }
      if (Array.isArray(payload.items) && payload.items.length > 0) {
        await Item.createDocuments(payload.items, { pack: unlocked.collection, keepId: true });
      }
    });
  }

  await syncCompendiums({ silent });
}

class BrasilisSyncLauncher extends (foundry.applications?.api?.ApplicationV2 ?? FormApplication) {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-sync`,
    window: { title: "Sincronizar Compêndios de Brasilis" }
  };

  async render() {
    await syncCompendiums({ silent: false });
    return this;
  }
}

Hooks.once("init", () => {
  registerBrasilisTraits();

  game.settings.register(MODULE_ID, "syncedSignature", {
    name: "Assinatura de Sincronização",
    scope: "world",
    config: false,
    type: String,
    default: ""
  });

  game.settings.registerMenu(MODULE_ID, "syncMenu", {
    name: "Sincronizar Links PF2e nos Compêndios",
    label: "Sincronizar Agora",
    hint: "Vincula automaticamente todas as magias de divindades e talentos oficiais (Weapon Infusion, Shield Block, Diehard, Void Healing) diretamente nos compêndios do módulo Brasilis e ativa a fonte no Compendium Browser.",
    icon: "fas fa-sync-alt",
    type: BrasilisSyncLauncher,
    restricted: true
  });

  const mod = game.modules.get(MODULE_ID);
  if (mod) {
    mod.api = {
      syncCompendiums,
      rebuildCompendiums
    };
  }
});

Hooks.once("ready", async () => {
  registerBrasilisTraits();

  if (!game.user.isGM || game.system.id !== "pf2e") return;

  const modVersion = game.modules.get(MODULE_ID)?.version ?? "1.1.0";
  const sysVersion = game.system.version ?? "";
  const currentSignature = `${modVersion}::${sysVersion}`;
  const savedSignature = game.settings.get(MODULE_ID, "syncedSignature");

  if (savedSignature !== currentSignature) {
    try {
      await syncCompendiums({ silent: false });
    } catch (err) {
      console.error(`[${MODULE_ID}] Erro ao sincronizar compêndios:`, err);
      ui.notifications?.error("Erro ao sincronizar os links PF2e do módulo Brasilis. Veja o console (F12).");
    }
  }
});
