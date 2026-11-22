import { endurance, soul, meters, meterColors, meterAnimations, tracker, dev, chatLog } from './index.js';
import { EnduranceBreakConfig } from './endurance/break-config.js';
import { damageTypeFeatures } from './endurance/damage-type-features.js';
import { ValuesConfig } from './values/values-config.js';
import { ENDURANCE_DEFAULTS, SOUL_DEFAULTS } from './values/values.js';
import { registerItemOverrideControls } from './values/item-overrides.js';
import { UndoRecorder, registerRestoredMessageOrdering, renderUndoControl } from './core/undo.js';
import { createSettingsSubmenu } from './core/settings-menu.js';
import { ReloadEveryoneMenu, reloadEveryone } from './core/reload.js';

/**
 * Settings grouped into their own submenus (registered with `config: false`, so
 * they no longer crowd the main list). Order here = order in the settings window.
 */
const SUBMENUS = [
	{
		key: 'break-fx-menu',
		i18n: 'BreakFx',
		icon: 'fas fa-burst',
		keys: ['break-fx-toggle', 'break-fx-sound', 'break-fx-file', 'break-fx-shake'],
	},
	{
		key: 'soul-rules-menu',
		i18n: 'SoulRules',
		icon: 'fas fa-ghost',
		keys: ['soul-long-rest-toggle', 'soul-item-blacklist', 'soul-section-blacklist'],
	},
	{ key: 'tracker-menu', i18n: 'Tracker', icon: 'fas fa-list-ol', keys: ['tracker-toggle', 'tracker-visibility'] },
	{ key: 'chat-menu', i18n: 'Chat', icon: 'fas fa-comment', keys: ['chat-message-toggle', 'hide-messages-toggle'] },
];
const SUBMENU_KEYS = new Set(SUBMENUS.flatMap(({ keys }) => keys));

// prettier-ignore
const { utils: { genericUtils } } = chrisPremades;

// ── Settings Registration ──────────────────────────────────────────────────────
Hooks.once('init', () => {
	game.settings.registerMenu('xeno-homebrew-mechanics', 'values-menu', {
		name: 'XHM.Menu.Values.Name',
		label: 'XHM.Menu.Values.Label',
		hint: 'XHM.Menu.Values.Hint',
		icon: 'fas fa-sliders',
		type: ValuesConfig,
		restricted: true,
	});

	game.settings.registerMenu('xeno-homebrew-mechanics', 'endurance-damage-items-menu', {
		name: 'XHM.Menu.EnduranceBreakItems.Name',
		label: 'XHM.Menu.EnduranceBreakItems.Label',
		hint: 'XHM.Menu.EnduranceBreakItems.Hint',
		icon: 'fas fa-bolt',
		type: EnduranceBreakConfig,
		restricted: true,
	});

	for (const { key, i18n, icon, keys } of SUBMENUS) {
		game.settings.registerMenu('xeno-homebrew-mechanics', key, {
			name: `XHM.Menu.${i18n}.Name`,
			label: `XHM.Menu.${i18n}.Label`,
			hint: `XHM.Menu.${i18n}.Hint`,
			icon,
			type: createSettingsSubmenu({ id: `xhm-${key}`, title: `XHM.Menu.${i18n}.Name`, keys }),
			restricted: true,
		});
	}

	game.settings.register('xeno-homebrew-mechanics', 'endurance-damage-items', {
		scope: 'world',
		config: false,
		type: Object,
		default: damageTypeFeatures,
	});

	for (const [key, defaults] of [
		['endurance-values', ENDURANCE_DEFAULTS],
		['soul-values', SOUL_DEFAULTS],
	]) {
		game.settings.register('xeno-homebrew-mechanics', key, {
			scope: 'world',
			config: false,
			type: Object,
			default: { ...defaults },
		});
	}

	const settings = [
		{
			key: 'endurance-toggle',
			name: 'XHM.Settings.EnduranceToggle.Name',
			hint: 'XHM.Settings.EnduranceToggle.Hint',
			type: Boolean,
			default: true,
		},
		{
			key: 'soul-toggle',
			name: 'XHM.Settings.SoulToggle.Name',
			hint: 'XHM.Settings.SoulToggle.Hint',
			type: Boolean,
			default: true,
		},
		{
			key: 'soul-long-rest-toggle',
			name: 'XHM.Settings.SoulLongRest.Name',
			hint: 'XHM.Settings.SoulLongRest.Hint',
			type: Boolean,
			default: false,
		},
		{
			key: 'debug-toggle',
			name: 'XHM.Settings.Debug.Name',
			hint: 'XHM.Settings.Debug.Hint',
			type: Boolean,
			default: false,
		},
		{
			key: 'chat-message-toggle',
			name: 'XHM.Settings.ChatMessages.Name',
			hint: 'XHM.Settings.ChatMessages.Hint',
			type: Boolean,
			default: false,
		},
		{
			key: 'meters-toggle',
			name: 'XHM.Settings.Meters.Name',
			hint: 'XHM.Settings.Meters.Hint',
			type: Boolean,
			default: true,
		},
		{
			key: 'tracker-toggle',
			name: 'XHM.Settings.Tracker.Name',
			hint: 'XHM.Settings.Tracker.Hint',
			type: Boolean,
			default: true,
			onChange: () => tracker.refresh(),
		},
		{
			key: 'tracker-visibility',
			name: 'XHM.Settings.TrackerVisibility.Name',
			hint: 'XHM.Settings.TrackerVisibility.Hint',
			type: String,
			choices: {
				full: 'XHM.Settings.TrackerVisibility.Full',
				bar: 'XHM.Settings.TrackerVisibility.Bar',
				none: 'XHM.Settings.TrackerVisibility.None',
			},
			default: 'bar',
			onChange: () => tracker.refresh(),
		},
		{
			key: 'break-fx-toggle',
			name: 'XHM.Settings.BreakFx.Name',
			hint: 'XHM.Settings.BreakFx.Hint',
			type: Boolean,
			default: true,
		},
		{
			key: 'break-fx-sound',
			name: 'XHM.Settings.BreakFxSound.Name',
			hint: 'XHM.Settings.BreakFxSound.Hint',
			type: String,
			filePicker: 'audio',
			default: 'modules/psfx/library/impacts/bludgeoning/v1/meleeattack-impacts-bludgeoning-02.ogg',
		},
		{
			key: 'break-fx-file',
			name: 'XHM.Settings.BreakFxFile.Name',
			hint: 'XHM.Settings.BreakFxFile.Hint',
			type: String,
			filePicker: 'imagevideo',
			default: '',
		},
		{
			key: 'break-fx-shake',
			name: 'XHM.Settings.BreakFxShake.Name',
			hint: 'XHM.Settings.BreakFxShake.Hint',
			type: Boolean,
			default: true,
		},
		{
			key: 'hide-messages-toggle',
			name: 'XHM.Settings.HideMessages.Name',
			hint: 'XHM.Settings.HideMessages.Hint',
			type: Boolean,
			default: false,
		},
		{
			key: 'soul-item-blacklist',
			name: 'XHM.Settings.SoulItemBlacklist.Name',
			hint: 'XHM.Settings.SoulItemBlacklist.Hint',
			type: String,
			default: 'Blessed Healer,Flames of Madness',
		},
		{
			key: 'soul-section-blacklist',
			name: 'XHM.Settings.SoulSectionBlacklist.Name',
			hint: 'XHM.Settings.SoulSectionBlacklist.Hint',
			type: String,
			default: 'Soulburst,Weakness Break',
		},
	];

	for (const { key, requiresReload, ...config } of settings) {
		game.settings.register('xeno-homebrew-mechanics', key, {
			...config,
			scope: 'world',
			config: !SUBMENU_KEYS.has(key),
			requiresReload: requiresReload ?? false,
		});
	}

	// One-click "reload every client" (replaces the old Force Reload checkbox).
	game.settings.registerMenu('xeno-homebrew-mechanics', 'reload-everyone', {
		name: 'XHM.Menu.Reload.Name',
		label: 'XHM.Menu.Reload.Label',
		hint: 'XHM.Menu.Reload.Hint',
		icon: 'fas fa-arrows-rotate',
		type: ReloadEveryoneMenu,
		restricted: true,
	});

	// Unbound by default; assign a key under Configure Controls → Xeno Homebrew Mechanics.
	game.keybindings.register('xeno-homebrew-mechanics', 'reload-everyone', {
		name: 'XHM.Reload.Keybinding',
		hint: 'XHM.Menu.Reload.Hint',
		editable: [],
		restricted: true,
		onDown: () => {
			reloadEveryone();
			return true;
		},
	});

	tracker.register();
	registerItemOverrideControls();
	registerRestoredMessageOrdering();

	console.log('xeno-homebrew-mechanics | Loaded');
});

// ── Per-Meter Colour Settings ──────────────────────────────────────────────────
// Registered on i18nInit (not init) because their names are formatted eagerly with
// `game.i18n.format`, and translations are only loaded after the `init` hook fires.

Hooks.once('i18nInit', () => {
	// Per-meter colour overrides (blank = Tidy theme default). Re-apply live on change.
	for (const { key, label } of meterColors) {
		game.settings.register('xeno-homebrew-mechanics', `meter-color-${key}`, {
			name: game.i18n.format('XHM.Settings.MeterColor.Name', { label }),
			hint: game.i18n.format('XHM.Settings.MeterColor.Hint', { label }),
			scope: 'world',
			config: true,
			type: String,
			default: '',
			onChange: () => meters.applyColors(),
		});
	}

	// Per-bar fill animation (Endurance / Soul). Open sheets re-render on change.
	for (const { key, label } of meterAnimations.meters) {
		game.settings.register('xeno-homebrew-mechanics', `meter-animation-${key}`, {
			name: game.i18n.format('XHM.Settings.MeterAnimation.Name', { label }),
			hint: game.i18n.format('XHM.Settings.MeterAnimation.Hint', { label }),
			scope: 'world',
			config: true,
			type: String,
			choices: meterAnimations.choices,
			default: 'scroll',
			onChange: () => meters.refreshSheets(),
		});
	}
});

// ── Global API ─────────────────────────────────────────────────────────────────

Hooks.once('ready', () => {
	globalThis['xenoHomebrewMechanics'] = { endurance, soul, meters, tracker, dev, chatLog, reloadEveryone };
	meters.applyColors();
	dev.debugLog('info', 'Global API registered on xenoHomebrewMechanics');
});

// ── Tidy5e Sheet Meters ────────────────────────────────────────────────────────

Hooks.once('tidy5e-sheet.ready', (api) => {
	meters.register(api);
});

// Add a native colour picker beside each meter-colour setting (blank = default).
// v13 passes an HTMLElement, v12 a jQuery object.
Hooks.on('renderSettingsConfig', (app, html) => {
	const form = html instanceof HTMLElement ? html : html[0];
	for (const { key, fallback } of meterColors) {
		const input = form.querySelector(`input[name="xeno-homebrew-mechanics.meter-color-${key}"]`);
		if (!input || input.dataset.hbmPicker) continue;
		input.dataset.hbmPicker = 'true';
		input.placeholder = 'Theme default';

		const picker = document.createElement('input');
		picker.type = 'color';
		picker.value = input.value || fallback;
		picker.addEventListener('input', () => (input.value = picker.value));
		input.addEventListener('input', () => (picker.value = input.value || fallback));
		input.insertAdjacentElement('afterend', picker);
	}
});

// ── Chat Message Visibility ────────────────────────────────────────────────────

Hooks.on('renderChatMessage', (message, [html]) => {
	if (game.user.isGM) return;
	if (message.speaker?.alias !== 'HBM') return;
	if (!game.settings.get('xeno-homebrew-mechanics', 'hide-messages-toggle')) return;

	const card = html.querySelector('.hbm-card');
	if (!card) return;

	for (const row of card.querySelectorAll('.hbm-row[data-actor-uuid]')) {
		const actor = fromUuidSync(row.dataset.actorUuid);
		if (!actor?.testUserPermission(game.user, 'OWNER')) row.style.display = 'none';
	}

	const entries = [];
	for (const el of card.children) {
		if (el.classList.contains('hbm-section-header')) {
			entries.push({ kind: 'section', header: el, rows: [] });
		} else if (el.classList.contains('hbm-row')) {
			const last = entries.at(-1);
			if (last?.kind === 'section') last.rows.push(el);
		} else if (el.classList.contains('hbm-divider')) {
			entries.push({ kind: 'hr', hr: el });
		}
	}

	for (const e of entries) {
		if (e.kind !== 'section') continue;
		e.visible = e.rows.some((r) => r.style.display !== 'none');
		if (!e.visible) e.header.style.display = 'none';
	}

	for (let i = 0; i < entries.length; i++) {
		if (entries[i].kind !== 'hr') continue;
		const before = entries.slice(0, i).some((x) => x.kind === 'section' && x.visible);
		const after = entries.slice(i + 1).some((x) => x.kind === 'section' && x.visible);
		if (!(before && after)) entries[i].hr.style.display = 'none';
	}

	if (!entries.some((e) => e.kind === 'section' && e.visible)) html.style.display = 'none';
});

// ── Clickable Chat Names → Pan to Token ──────────────────────────────────────────

/**
 * Pan the canvas to an actor's token on the current scene (and select it if owned).
 * Mirrors the combat tracker's pan-to-combatant behaviour.
 * @param {string} actorUuid
 */
async function panToActorToken(actorUuid) {
	if (!canvas.ready) return;
	const actor = fromUuidSync(actorUuid);
	if (!actor) return;

	const token = actor.token?.object ?? actor.getActiveTokens(false, false)[0];
	if (!token) {
		ui.notifications.warn(game.i18n.format('XHM.Chat.NoToken', { name: actor.name }));
		return;
	}
	if (!token.visible) {
		ui.notifications.warn(game.i18n.localize('COMBAT.WarnNonVisibleToken'));
		return;
	}

	if (token.isOwner) token.control({ releaseOthers: true });
	await canvas.animatePan({ ...token.center, scale: Math.max(canvas.stage.scale.x, 0.5) });
}

// Make actor names in HBM chat cards clickable to jump to their token (all users).
Hooks.on('renderChatMessage', (message, [html]) => {
	if (message.speaker?.alias !== 'HBM') return;

	for (const row of html.querySelectorAll('.hbm-row[data-actor-uuid]')) {
		const name = row.querySelector('.hbm-name');
		if (!name) continue;
		name.classList.add('hbm-name--link');
		name.title = game.i18n.localize('XHM.Chat.PanToToken');
		name.addEventListener('click', () => panToActorToken(row.dataset.actorUuid));
	}

	renderUndoControl(message, html);
});

// ── MidiQOL Workflow ───────────────────────────────────────────────────────────

Hooks.on('midi-qol.postActiveEffects', async (workflow) => {
	const enduranceEnabled = game.settings.get('xeno-homebrew-mechanics', 'endurance-toggle');
	const soulEnabled = game.settings.get('xeno-homebrew-mechanics', 'soul-toggle');

	dev.debugGroupStart(
		`${workflow.actor.name}: ${workflow.item.name} — endurance: ${enduranceEnabled}, soul: ${soulEnabled}`,
	);

	// Stamp lastHit on all targets for damage-less activities (e.g. Magic Missile launcher)
	// so downstream bolt workflows from the same item/activity/turn are de-duplicated.
	if (!workflow.damageList?.length && workflow.targets?.size) {
		const combatRound = game.combat?.round ?? null;
		const combatTurn = game.combat?.turn ?? null;
		await Promise.all(
			[...workflow.targets].map((token) => {
				const tokenDoc = token.document ?? token;
				dev.debugLog('info', `Set lastHit (no damage) for ${tokenDoc.name}`, {
					itemUuid: workflow.item.uuid,
					activityUuid: workflow.activity.uuid,
					round: combatRound,
					turn: combatTurn,
				});
				return genericUtils.update(tokenDoc, {
					flags: {
						'xeno-homebrew-mechanics': {
							lastHit: {
								itemUuid: workflow.item.uuid,
								activityUuid: workflow.activity.uuid,
								round: combatRound,
								turn: combatTurn,
							},
						},
					},
				});
			}),
		);
	}

	if (!workflow.damageList?.length) {
		dev.debugGroupEnd();
		return;
	}

	dev.debugWorkflow(workflow);
	dev.debugDamageList(workflow.damageList);

	const sections = [];
	const undo = new UndoRecorder();

	if (enduranceEnabled) {
		const s = await endurance.checkEndurance(workflow.damageList, workflow, undo);
		if (s) sections.push(s);
	} else {
		dev.debugLog('warning', 'Endurance processing disabled — skipping');
	}

	if (soulEnabled) {
		const s = await soul.calculateSoul(workflow, undo);
		if (s) sections.push(s);
	} else {
		dev.debugLog('warning', 'Soul processing disabled — skipping');
	}

	if (sections.length > 0) {
		await chatLog.send(`<div class="hbm-card">${sections.join('<hr class="hbm-divider">')}</div>`, { undo });
	}

	dev.debugGroupEnd();
});

// ── Long Rest Reset ────────────────────────────────────────────────────────────

Hooks.on('dnd5e.longRest', async (actor) => {
	if (!game.user.isGM) return;
	if (!game.settings.get('xeno-homebrew-mechanics', 'soul-toggle')) return;
	if (!game.settings.get('xeno-homebrew-mechanics', 'soul-long-rest-toggle')) return;

	dev.debugGroupStart(`Long Rest — Soul Reset: ${actor.name}`);
	await soul.resetSoul(actor);
	dev.debugGroupEnd();
});

// ── Combat End Reset ───────────────────────────────────────────────────────────

Hooks.on('deleteCombat', async (combat) => {
	if (!game.user.isGM) return;

	const combatants = [...combat.combatants];

	dev.debugGroupStart('Combat End — Endurance Reset');
	dev.debugLog('info', `Resetting endurance for ${combatants.length} combatant${combatants.length !== 1 ? 's' : ''}`);

	await Promise.all(
		combatants.map(async (combatant) => {
			try {
				await endurance.resetEndurance(combatant.actor);
			} catch (err) {
				dev.debugLog(
					'warning',
					`Could not reset endurance for ${combatant.actor?.name ?? 'unknown'}: ${err.message}`,
				);
			}
		}),
	);

	dev.debugLog('success', 'Endurance reset complete');
	dev.debugGroupEnd();
});
