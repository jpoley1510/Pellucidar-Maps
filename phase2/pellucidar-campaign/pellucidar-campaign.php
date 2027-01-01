<?php
/**
 * Plugin Name: Pellucidar Campaign Manager
 * Description: Authenticated Savage Worlds campaign character library and player advancement requests.
 * Version: 0.2.0
 * Requires at least: 6.5
 * Requires PHP: 8.3
 * Author: Pellucidar Campaign
 */
if (!defined('ABSPATH')) exit;
require_once __DIR__.'/logic.php';
define('PCA_VERSION','0.2.0');
function pca_guide(): array { static $data; if (!$data) $data=require __DIR__.'/data/guide.php'; return $data; }
function pca_table(): string { global $wpdb; return $wpdb->prefix.'pellucidar_campaign'; }
function pca_activate(): void {
    global $wpdb;
    if (PHP_VERSION_ID < 80300) wp_die('Pellucidar requires PHP 8.3 or newer.');
    require_once ABSPATH.'wp-admin/includes/upgrade.php';
    $table=pca_table();
    dbDelta("CREATE TABLE $table (
        id bigint(20) unsigned NOT NULL,
        revision bigint(20) unsigned NOT NULL DEFAULT 1,
        payload longtext NOT NULL,
        PRIMARY KEY  (id)
    ) ".$wpdb->get_charset_collate().";");
    $payload=wp_json_encode(pca_initial(pca_guide()['seeds']),JSON_UNESCAPED_UNICODE);
    if (!$payload || false === $wpdb->query($wpdb->prepare("INSERT IGNORE INTO $table (id,revision,payload) VALUES (1,1,%s)",$payload))) wp_die('Campaign database could not be initialized.');
    add_role('pellucidar_player','Pellucidar Player',['read'=>true,'pellucidar_play'=>true]);
    add_role('pellucidar_gm','Pellucidar GM',['read'=>true,'pellucidar_manage'=>true]);
}
register_activation_hook(__FILE__,'pca_activate');

function pca_is_gm(): bool { return is_user_logged_in() && (current_user_can('manage_options') || current_user_can('pellucidar_manage')); }
function pca_is_player(): bool { return is_user_logged_in() && current_user_can('pellucidar_play'); }
function pca_valid_player(int $id): bool {
    $u=get_userdata($id);
    return $u && user_can($u,'pellucidar_play') && !user_can($u,'manage_options') && !user_can($u,'pellucidar_manage');
}
function pca_private_headers(): void {
    if (!defined('DONOTCACHEPAGE')) define('DONOTCACHEPAGE',true);
    nocache_headers();
    header('Cache-Control: private, no-store, no-cache, max-age=0, must-revalidate');
    header('Vary: Cookie',false);
    header('X-Robots-Tag: noindex, nofollow, noarchive');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
    header('X-Frame-Options: SAMEORIGIN');
}
function pca_state(): array {
    global $wpdb; $table=pca_table();
    $row=$wpdb->get_row("SELECT revision,payload FROM $table WHERE id=1",ARRAY_A);
    if (!$row) throw new PCA_Error('Campaign storage is unavailable. Contact the GM.',503);
    $state=json_decode($row['payload'],true);
    if (!is_array($state) || !isset($state['records'],$state['assignments'],$state['grants'],$state['requests'])) throw new PCA_Error('Campaign data is unavailable. Contact the GM.',503);
    return ['revision'=>(int)$row['revision'],'state'=>$state];
}
function pca_update(array $state, int $revision): int {
    global $wpdb; $table=pca_table();
    $payload=wp_json_encode($state,JSON_UNESCAPED_UNICODE);
    if (!$payload || strlen($payload)>8000000) throw new PCA_Error('Campaign data exceeds the storage limit.');
    $result=$wpdb->query($wpdb->prepare("UPDATE $table SET payload=%s,revision=revision+1 WHERE id=1 AND revision=%d",$payload,$revision));
    if ($result===false) throw new PCA_Error('Could not save campaign data.',503);
    if ($result!==1) throw new PCA_Error('Another campaign change was saved. Reload before trying again.',409);
    return $revision+1;
}
function pca_response(array $state,int $rev,bool $gm,int $actor): array {
    $out=['revision'=>$rev,'role'=>$gm?'gm':'player','state'=>$gm?$state:pca_player_view($state,$actor)];
    if ($gm) {
        $out['players']=[];
        foreach (get_users(['role'=>'pellucidar_player','fields'=>['ID','display_name'],'orderby'=>'display_name']) as $u) {
            if (pca_valid_player((int)$u->ID)) $out['players'][]=['id'=>(int)$u->ID,'name'=>$u->display_name];
        }
    }
    return $out;
}
function pca_rpc(): void {
    pca_private_headers();
    try {
        $actor=get_current_user_id(); $gm=pca_is_gm(); $player=pca_is_player();
        pca_role_guard($actor,$gm,$player,'get');
        if (!is_ssl()) throw new PCA_Error('HTTPS required.',403);
        if ($_SERVER['REQUEST_METHOD']!=='POST') throw new PCA_Error('POST required.',405);
        if (!check_ajax_referer('pca_rpc','nonce',false)) throw new PCA_Error('Session expired. Reload and sign in again.',403);
        $raw=isset($_POST['payload']) && is_string($_POST['payload']) ? wp_unslash($_POST['payload']) : '';
        if (strlen($raw)>8000000) throw new PCA_Error('Request too large.',413);
        $body=json_decode($raw,true);
        if (!is_array($body)) throw new PCA_Error('Invalid request.');
        $action=is_string($body['command'] ?? null)?$body['command']:'';
        pca_role_guard($actor,$gm,$player,$action);
        $current=pca_state();
        if ($action==='get') wp_send_json_success(pca_response($current['state'],$current['revision'],$gm,$actor));
        if (!is_int($body['revision'] ?? null) || $body['revision']!==$current['revision']) throw new PCA_Error('Campaign changed. Reload before trying again.',409);
        $state=pca_apply($current['state'],$action,$body,$actor,$gm,$player,pca_guide()['seeds'],'pca_valid_player');
        $revision=pca_update($state,$current['revision']);
        wp_send_json_success(pca_response($state,$revision,$gm,$actor));
    } catch (PCA_Error $e) {
        wp_send_json_error(['message'=>$e->getMessage()],$e->status);
    } catch (Throwable $e) {
        error_log('Pellucidar campaign request failed.');
        wp_send_json_error(['message'=>'Campaign request failed. Contact the GM.'],500);
    }
}
add_action('wp_ajax_pca_rpc','pca_rpc');
add_action('wp_ajax_nopriv_pca_rpc','pca_rpc');
function pca_url(): string { return add_query_arg('pellucidar','1',home_url('/')); }
function pca_portal_init(): void {
    if (isset($_GET['pellucidar']) || isset($_GET['pellucidar_portrait'])) {
        if (!defined('DONOTCACHEPAGE')) define('DONOTCACHEPAGE',true);
    }
}
add_action('init','pca_portal_init',0);
function pca_template(): void {
    if (isset($_GET['pellucidar_portrait'])) {
        pca_private_headers();
        if (!is_ssl() || !pca_is_gm()) { status_header(403); exit; }
        $id=is_string($_GET['pellucidar_portrait'])?sanitize_key($_GET['pellucidar_portrait']):'';
        $portraits=require __DIR__.'/data/portraits.php';
        if (!isset($portraits[strtoupper($id)])) { status_header(404); exit; }
        header('Content-Type: image/jpeg'); echo base64_decode($portraits[strtoupper($id)],true); exit;
    }
    if (!isset($_GET['pellucidar']) || $_GET['pellucidar']!=='1') return;
    pca_private_headers();
    if (!is_ssl()) { status_header(403); echo 'Pellucidar requires HTTPS.'; exit; }
    $gm=pca_is_gm(); $player=pca_is_player(); $authenticated=$gm || $player;
    $config=['ajax'=>admin_url('admin-ajax.php'),'nonce'=>$authenticated?wp_create_nonce('pca_rpc'):'',
        'portal'=>pca_url(),'portrait'=>add_query_arg('pellucidar_portrait','N000',home_url('/')),
        'role'=>$gm?'gm':($player?'player':'guest')];
    require __DIR__.'/portal.php';
    exit;
}
add_action('template_redirect','pca_template',0);
function pca_admin_menu(): void {
    if (pca_is_gm()) add_menu_page('Pellucidar Campaign','Pellucidar','read','pellucidar-campaign','pca_admin_page','dashicons-book-alt',30);
}
add_action('admin_menu','pca_admin_menu');
function pca_admin_page(): void {
    if (!pca_is_gm()) wp_die('GM access required.');
    echo '<div class="wrap"><h1>Pellucidar: Beyond the Wasteland</h1><p><a class="button button-primary" href="'.esc_url(pca_url()).'">Open Campaign Manager</a></p><p>For accounts, use Users → Add New and the Pellucidar Player role. Share individual login details privately. Do not grant players Administrator permissions.</p><p>Phase 2 foundations: shared character storage, role permissions, ownership, GM-authorized advancement requests. Do not place private data on the existing public GitHub Pages site.</p></div>';
}

