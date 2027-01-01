<?php if (!defined('ABSPATH')) exit; ?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><title>Pellucidar | Beyond the Wasteland</title>
<link rel="stylesheet" href="<?php echo esc_url(plugins_url('assets/site.css',__FILE__)); ?>?v=<?php echo esc_attr(PCA_VERSION); ?>">
<link rel="stylesheet" href="<?php echo esc_url(plugins_url('assets/characters.css',__FILE__)); ?>?v=<?php echo esc_attr(PCA_VERSION); ?>">
<?php if ($authenticated): ?>
<script>window.PCA_CONFIG=<?php echo wp_json_encode($config,JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT); ?>;</script>
<script defer src="<?php echo esc_url(plugins_url('assets/api.js',__FILE__)); ?>?v=<?php echo esc_attr(PCA_VERSION); ?>"></script>
<?php if ($gm): ?>
<script>window.PELLUCIDAR_DATA=<?php echo wp_json_encode(pca_guide(),JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT); ?>;</script>
<script defer src="<?php echo esc_url(plugins_url('assets/characters.js',__FILE__)); ?>?v=<?php echo esc_attr(PCA_VERSION); ?>"></script>
<?php else: ?>
<script defer src="<?php echo esc_url(plugins_url('assets/player.js',__FILE__)); ?>?v=<?php echo esc_attr(PCA_VERSION); ?>"></script>
<?php endif; endif; ?>
</head><body>
<header class="site-header"><div class="header-inner"><a class="brand" href="<?php echo esc_url(pca_url()); ?>"><span class="brand-name">PELLUCIDAR</span><span class="brand-subtitle">Adventure Beyond the Wasteland</span></a>
<nav class="site-nav" aria-label="Campaign navigation"><?php if ($authenticated): ?><span><?php echo $gm?'Game Master':'Player'; ?></span><a href="<?php echo esc_url(wp_logout_url(pca_url())); ?>">Sign out</a><?php endif; ?></nav></div></header>
<?php if (!$authenticated): ?>
<main class="access"><section class="login-card"><p class="eyebrow">Private campaign</p><h1>Enter Pellucidar</h1><p>A world beyond the surface awaits.</p>
<?php if (is_user_logged_in()): ?><p>Your WordPress account has not been assigned a Pellucidar role. Ask your GM for access.</p><a class="button-link" href="<?php echo esc_url(wp_logout_url(pca_url())); ?>">Sign out</a>
<?php else: ?><p>Sign in with your campaign account to view your characters and campaign resources.</p><a class="button-link primary" href="<?php echo esc_url(wp_login_url(pca_url())); ?>">Sign in</a><p class="small"><a href="<?php echo esc_url(wp_lostpassword_url(pca_url())); ?>">Forgot your password?</a></p><?php endif; ?></section></main>
<?php elseif ($gm): ?>
<main class="character-main" id="gmMain">
<div class="page-head"><div><p class="eyebrow">Game Master</p><h1 class="page-title">Characters</h1><p class="lead">Shared Heroes and NPCs • campaign database</p></div><div class="action-row"><button class="primary" id="newHero">+ New Hero</button><button id="newNpc">+ New NPC</button></div></div>
<details class="guide-notes references"><summary>Campaign reference volumes (legacy public site)</summary><p>Read-only references from Phase 1 are still publicly accessible on GitHub. Private notes and new player records belong here; do not put them in the public repository.</p><div class="action-row"><a href="https://jpoley1510.github.io/Pellucidar-Maps/village-atlas.html" target="_blank" rel="noopener">Village Atlas</a><a href="https://jpoley1510.github.io/Pellucidar-Maps/bestiary.html" target="_blank" rel="noopener">Bestiary</a><a href="https://jpoley1510.github.io/Pellucidar-Maps/peoples.html" target="_blank" rel="noopener">Peoples</a></div></details>
<div class="storage-note"><strong>Shared campaign database.</strong> Saves are stored on the server. Players can view only their assigned Heroes. Advance authorizations are single use and require GM review. Export backups regularly.</div>
<div class="library-tools"><div class="tabs" role="group" aria-label="Character category"><button data-filter="all" aria-pressed="true">All <span id="allCount">0</span></button><button data-filter="NPC" aria-pressed="false">NPCs <span id="npcCount">0</span></button><button data-filter="Hero" aria-pressed="false">Heroes <span id="heroCount">0</span></button></div><div class="action-row"><button id="exportBackup">Export character backup</button><label class="upload-button" for="importBackup">Import backup</label><input type="file" id="importBackup" accept=".json,application/json" class="sr-only"><button id="reloadState">Refresh</button></div></div>
<p id="status" role="status" aria-live="polite">Loading campaign…</p>
<div class="workspace"><aside class="library-pane"><label class="sr-only" for="search">Search characters</label><input type="search" id="search" placeholder="Search characters, race, profession."><div id="resultCount" class="result-count"></div><div id="characterList" class="character-list" aria-label="Character list"></div></aside>
<section class="sheet-pane" id="sheetPane" aria-label="Character sheet"><div id="sheet"><div class="empty"><h2>Loading characters</h2></div></div></section></div>
<section class="guide-notes" id="gmControl" aria-label="Player accounts and advance authorization"><h2>Player access and advances</h2><p>Loading…</p></section>
<details class="guide-notes"><summary>Volume III and conversion notes</summary><p>13 named reference NPCs: N027–N039. Reference profiles are not validated starting builds. The character editor's starting budget audit is informational; it does not validate all SWADE prerequisites or advancement choices. Keep copies of original reference and native-app JSON exports.</p></details>
</main>
<?php else: ?>
<main class="character-main" id="playerMain"><div class="page-head"><div><p class="eyebrow">Player dashboard</p><h1 class="page-title">My characters</h1><p class="lead">Open your character sheet or submit an authorized advancement.</p></div><button id="playerRefresh">Refresh</button></div>
<p id="playerStatus" role="status" aria-live="polite">Loading your Heroes…</p>
<div class="workspace"><aside class="library-pane"><div id="playerList" class="character-list"></div></aside><section class="sheet-pane" id="playerSheet"><div class="empty"><h2>Loading characters</h2></div></section></div></main>
<?php endif; ?>
<footer>Pellucidar: Beyond the Wasteland · Campaign Manager <?php echo esc_html(PCA_VERSION); ?></footer>
</body></html>
