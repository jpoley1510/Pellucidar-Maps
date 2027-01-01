<?php
if (!defined('ABSPATH') && !defined('PCA_TEST')) exit;

// Explicit immutable resource allowlist, generated from the reviewed Git source.
function pca_site_manifest(): array { static $m; if ($m===null) $m=require __DIR__.'/reference/manifest.php'; return $m; }
function pca_site_access(string $class,bool $gm,bool $player): bool {
    return $class==='public' || ($class==='atlas' && ($gm || $player)) || ($class==='gm' && $gm);
}
function pca_site_resource(string $path): ?array {
    $m=pca_site_manifest(); return $m[$path]??null;
}
function pca_site_request(): ?string {
    if (isset($_GET['pellucidar_site'])) return is_string($_GET['pellucidar_site'])?wp_unslash($_GET['pellucidar_site']):'__invalid__';
    $path=parse_url($_SERVER['REQUEST_URI']??'',PHP_URL_PATH);
    $base=rtrim((string)parse_url(home_url('/'),PHP_URL_PATH),'/');
    if (!is_string($path) || ($base!=='' && !str_starts_with($path,$base.'/'))) return null;
    $path=substr($path,strlen($base));
    if (in_array($path,['/index.html','/bestiary.html','/peoples.html','/village-atlas.html','/characters.html'],true)) return substr($path,1);
    if ($path==='/' && empty($_GET)) return 'index.html';
    return null;
}
function pca_site_url(string $path='index.html'): string {
    if ($path==='index.html') return home_url('/');
    if ($path==='characters.html') return pca_url();
    return add_query_arg('pellucidar_site',$path,home_url('/'));
}
function pca_site_init(): void {
    if (pca_site_request()!==null && !defined('DONOTCACHEPAGE')) define('DONOTCACHEPAGE',true);
}
function pca_site_render(): void {
    $path=pca_site_request(); if ($path===null) return;
    pca_private_headers();
    if (!is_ssl()) { status_header(403); exit('Pellucidar requires HTTPS.'); }
    if ($path==='characters.html') { wp_safe_redirect(pca_url()); exit; }
    $entry=pca_site_resource($path);
    if (!$entry) { status_header(404); exit('Campaign resource not found.'); }
    $gm=pca_is_gm(); $player=pca_is_player();
    if (!pca_site_access($entry['access'],$gm,$player)) {
        if ($entry['mime']==='text/html; charset=UTF-8' && !is_user_logged_in()) {
            wp_safe_redirect(wp_login_url(pca_site_url($path))); exit;
        }
        status_header(403); header('Content-Type: text/html; charset=UTF-8');
        echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Campaign access</title><body style="font:1.1rem Georgia;background:#f4eee0;color:#203b2e;padding:2rem"><h1>Campaign access required</h1><p>This resource is available only to authorized campaign members.</p><p><a href="'.esc_url(home_url('/')).'">Return to Pellucidar</a> � <a href="'.esc_url(pca_url()).'">Characters</a></p></body></html>'; exit;
    }
    status_header(200); header('Content-Type: '.$entry['mime']);
    if ($entry['mime']==='text/html; charset=UTF-8') {
        $html=base64_decode(require __DIR__.'/reference/payload/'.$entry['file'],true);
        if ($html===false) { status_header(500); exit; }
        $label=$gm?'Game Master � Sign out':($player?'Player � Sign out':(is_user_logged_in()?'Sign out':'Sign in'));
        $account=is_user_logged_in()?wp_logout_url(home_url('/')):wp_login_url(home_url('/'));
        $accountLink='<a class="campaign-account" href="'.esc_url($account).'">'.esc_html($label).'</a>';
        // A player sees the player-facing atlas and their own character dashboard, not GM book links.
        if ($player && !$gm) $html=preg_replace('~<!--GM-START-->.*?<!--GM-END-->~s','',$html);
        $html=str_replace('<!--ACCOUNT-->',$accountLink,$html);
        echo $html; exit;
    }
    $data=base64_decode(require __DIR__.'/reference/payload/'.$entry['file'],true);
    if ($data===false) { status_header(500); exit; }
    header('Content-Length: '.strlen($data)); echo $data; exit;
}
if (defined('ABSPATH')) {
    add_action('init','pca_site_init',0);
    add_action('template_redirect','pca_site_render',-5);
}