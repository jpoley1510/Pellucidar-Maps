<?php
// Pure campaign policy. WordPress supplies the authenticated actor and persistence.
if (!defined('ABSPATH') && !defined('PCA_TEST')) { exit; }

final class PCA_Error extends RuntimeException {
    public int $status;
    public function __construct(string $message, int $status = 400) {
        parent::__construct($message); $this->status = $status;
    }
}
function pca_id($id): string {
    if (!is_string($id) || !preg_match('/^[A-Za-z0-9_-]{1,100}$/D', $id) ||
        ctype_digit($id) || in_array(strtolower($id), ['__proto__','prototype','constructor'], true)) {
        throw new PCA_Error('Invalid character identifier.');
    }
    return $id;
}
function pca_text($value, int $limit, string $field): string {
    if (!is_string($value) || strlen($value) > $limit || !preg_match('//u', $value) ||
        preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f]/', $value)) {
        throw new PCA_Error('Invalid ' . $field . '.');
    }
    return $value;
}
function pca_number($v, int $min, int $max, string $field, bool $nullable = false) {
    if ($v === null && $nullable) return null;
    if (!is_int($v) || $v < $min || $v > $max) throw new PCA_Error('Invalid ' . $field . '.');
    return $v;
}
function pca_record(array $r, array $seed_ids): array {
    $id = pca_id($r['id'] ?? null);
    $name = trim(pca_text($r['name'] ?? null, 480, 'name'));
    if ($name === '') throw new PCA_Error('Character name required.');
    $kind = $r['kind'] ?? '';
    if (!in_array($kind, ['Hero','NPC'], true)) throw new PCA_Error('Invalid character type.');
    $seed = in_array($id, $seed_ids, true);
    if ($seed && $kind !== 'NPC') throw new PCA_Error('Reference NPCs must remain NPCs.');
    $attrs = $r['attributes'] ?? null;
    if (!is_array($attrs) || count($attrs) !== 5 || array_keys($attrs) !== range(0,4)) throw new PCA_Error('Five attributes required.');
    foreach ($attrs as $d) {
        if (!is_string($d) || !preg_match('/^d(?:4|6|8|10|12)(?:\+[1-9][0-9]?)?$/Di', $d)) throw new PCA_Error('Invalid attribute die.');
    }
    $out = ['id'=>$id, 'name'=>$name, 'kind'=>$kind, 'attributes'=>array_map('strtolower',$attrs),
        'wildCard'=>$kind === 'Hero' || ($r['wildCard'] ?? false) === true, 'seed'=>$seed,
        'autoStats'=>($r['autoStats'] ?? false) === true];
    foreach (['race','ancestry','profession','rank','source','sizeNote','templateNote'] as $k) $out[$k] = pca_text($r[$k] ?? '', 4000, $k);
    foreach (['skills','gear','edges','hindrances','abilities','attacks','notes','encounter','resources','roleplay','history'] as $k) $out[$k] = pca_text($r[$k] ?? '', 40000, $k);
    foreach (['pace','parry','toughness','armor'] as $k) $out[$k] = pca_number($r[$k] ?? null,0,999,$k,true);
    $out['size'] = pca_number($r['size'] ?? null,-20,100,'size',true);
    $out['advances'] = pca_number($r['advances'] ?? null,0,999,'advances',$kind === 'NPC');
    foreach (['parryModifier','toughnessModifier'] as $k) $out[$k] = pca_number($r[$k] ?? 0,-100,100,$k);
    foreach (['bonusAttributes','bonusSkills'] as $k) $out[$k] = pca_number($r[$k] ?? 0,0,100,$k);
    $out['sourcePage'] = pca_number($r['sourcePage'] ?? null,1,9999,'source page',true);
    $image = pca_text($r['image'] ?? '',120,'image');
    $out['image'] = preg_match('~^character-art/N0(?:2[7-9]|3[0-9])\.jpg$~D',$image) ? $image : '';
    return $out;
}
function pca_initial(array $seeds): array {
    $ids = array_column($seeds,'id');
    return ['records'=>array_map(fn($r)=>pca_record($r,$ids),$seeds), 'assignments'=>[], 'grants'=>[], 'requests'=>[]];
}
function pca_record_index(array $state, string $id): int {
    foreach ($state['records'] as $i=>$r) if ($r['id'] === $id) return $i;
    throw new PCA_Error('Character not found.',404);
}
function pca_role_guard(int $actor, bool $gm, bool $player, string $action): void {
    if ($actor <= 0 || (!$gm && !$player)) throw new PCA_Error('Sign in with an authorized campaign account.',403);
    if ($action === 'get') return;
    if (str_starts_with($action,'gm_') && !$gm) throw new PCA_Error('Game Master access required.',403);
    if ($action === 'player_request' && (!$player || $gm)) throw new PCA_Error('Player access required.',403);
    if (!in_array($action,['gm_replace','gm_assign','gm_grant','gm_review','player_request'],true)) throw new PCA_Error('Unknown action.',400);
}
function pca_player_view(array $state, int $actor): array {
    $allowed=['id','name','kind','wildCard','race','ancestry','profession','rank','advances','attributes',
        'pace','parry','toughness','size','armor','skills','gear','edges','hindrances','abilities','attacks','history'];
    $records=[]; $grants=[]; $requests=[];
    foreach ($state['records'] as $r) {
        $id=$r['id'];
        if ($r['kind'] !== 'Hero' || ($state['assignments'][$id] ?? 0) !== $actor) continue;
        $records[]=array_intersect_key($r,array_flip($allowed));
        $grants[$id]=($state['grants'][$id] ?? false) === true;
        if (isset($state['requests'][$id]) && $state['requests'][$id]['actor'] === $actor) {
            $requests[$id]=array_intersect_key($state['requests'][$id],array_flip(['type','details','status','submitted','reviewed','response','baseAdvances']));
        }
    }
    return ['records'=>$records,'grants'=>$grants,'requests'=>$requests];
}
function pca_pending(array $state,string $id): bool {
    return ($state['requests'][$id]['status'] ?? '') === 'pending';
}
function pca_apply(array $state, string $action, array $body, int $actor, bool $gm, bool $player, array $seeds, callable $valid_player): array {
    pca_role_guard($actor,$gm,$player,$action);
    $seed_ids=array_column($seeds,'id');
    if ($action === 'gm_replace') {
        $incoming=$body['records'] ?? null;
        if (!is_array($incoming) || !array_is_list($incoming) || count($incoming)>1000) throw new PCA_Error('Invalid character collection.');
        $new=[]; $seen=[];
        foreach ($incoming as $r) {
            if (!is_array($r)) throw new PCA_Error('Invalid character record.');
            $n=pca_record($r,$seed_ids);
            if (isset($seen[$n['id']])) throw new PCA_Error('Duplicate character identifier.');
            $seen[$n['id']]=true; $new[]=$n;
        }
        // Resetting/removing a source NPC restores its original data, never deletes it.
        foreach ($seeds as $r) if (!isset($seen[$r['id']])) { $new[]=pca_record($r,$seed_ids); $seen[$r['id']]=true; }
        $heros=[]; foreach ($new as $r) if ($r['kind']==='Hero') $heros[$r['id']]=true;
        foreach ($state['assignments'] as $id=>$owner) if (!isset($heros[$id])) {
            if (pca_pending($state,$id)) throw new PCA_Error('Resolve the pending advance before removing or converting this Hero.',409);
            unset($state['assignments'][$id],$state['grants'][$id],$state['requests'][$id]);
        }
        $state['records']=$new; return $state;
    }
    $id=pca_id($body['id'] ?? null);
    // Ownership is checked before lookup in the player pathway to avoid ID enumeration.
    if ($action === 'player_request' && ($state['assignments'][$id] ?? 0) !== $actor) throw new PCA_Error('Character not available.',403);
    $i=pca_record_index($state,$id);
    $r=$state['records'][$i];
    if ($r['kind'] !== 'Hero') throw new PCA_Error('Only Heroes can have player assignments and advances.');
    if ($action === 'gm_assign') {
        if (pca_pending($state,$id)) throw new PCA_Error('Resolve the pending advance before reassigning this Hero.',409);
        $owner=pca_number($body['owner'] ?? null,0,PHP_INT_MAX,'player account');
        if ($owner !== 0 && !$valid_player($owner)) throw new PCA_Error('Choose an existing campaign Player.');
        if (($state['assignments'][$id] ?? 0) !== $owner) {
            if ($owner === 0) unset($state['assignments'][$id]); else $state['assignments'][$id]=$owner;
            unset($state['grants'][$id],$state['requests'][$id]);
        }
    } elseif ($action === 'gm_grant') {
        $owner=$state['assignments'][$id] ?? 0;
        if (!$owner || !$valid_player($owner)) throw new PCA_Error('Assign this Hero to a Player first.');
        if (pca_pending($state,$id)) throw new PCA_Error('A request is already awaiting review.',409);
        if (!is_bool($body['enabled'] ?? null)) throw new PCA_Error('Invalid authorization.');
        $state['grants'][$id]=$body['enabled'];
    } elseif ($action === 'player_request') {
        if (($state['grants'][$id] ?? false) !== true || pca_pending($state,$id)) throw new PCA_Error('No unused GM authorization.',403);
        $type=$body['type'] ?? '';
        if (!in_array($type,['Edge','Attribute','Skill(s)','Hindrance'],true)) throw new PCA_Error('Choose a valid advance type.');
        $details=trim(pca_text($body['details'] ?? null,4000,'advance details'));
        if ($details==='') throw new PCA_Error('Describe your proposed advancement.');
        $state['grants'][$id]=false; // One authorization, exactly one submission, consumed atomically.
        $state['requests'][$id]=['actor'=>$actor,'type'=>$type,'details'=>$details,'status'=>'pending',
            'submitted'=>gmdate('c'),'baseAdvances'=>$r['advances']];
    } elseif ($action === 'gm_review') {
        if (!pca_pending($state,$id)) throw new PCA_Error('No pending request.',409);
        $request=$state['requests'][$id];
        $decision=$body['decision'] ?? '';
        if (!in_array($decision,['applied','declined'],true)) throw new PCA_Error('Invalid decision.');
        $response=trim(pca_text($body['response'] ?? '',4000,'review note'));
        if ($decision === 'applied') {
            if ($r['advances'] !== $request['baseAdvances']+1) throw new PCA_Error('First edit and save the Hero with exactly one additional Advance; review the chosen traits.');
            $line='Advance '.$r['advances'].' (GM reviewed): '.$request['type'].' — '.$request['details'];
            $state['records'][$i]['history']=pca_text(trim($r['history']."\n".$line),40000,'history');
        }
        $state['requests'][$id]['status']=$decision;
        $state['requests'][$id]['reviewed']=gmdate('c');
        $state['requests'][$id]['response']=$response;
    }
    return $state;
}
