<?php
define('PCA_TEST',true);
require __DIR__.'/../pellucidar-campaign/logic.php';
$n=0;
function check($condition,$message){global $n;$n++;if(!$condition)throw new RuntimeException("FAIL: ".$message);echo "PASS: ".$message."\n";}
function deny(callable $f,int $code,$msg){try{$f();throw new RuntimeException("FAIL: ".$msg." (allowed)");}catch(PCA_Error $e){check($e->status===$code,$msg." (".$e->status.")");}}
function hero($id,$name){return ['id'=>$id,'name'=>$name,'kind'=>'Hero','attributes'=>['d4','d6','d4','d8','d6'],'advances'=>0,'notes'=>'GM secret','encounter'=>'GM only','history'=>'','gear'=>'Spear'];}
$seed=hero('N027','Seed NPC');$seed['kind']='NPC';$seed['advances']=null;
$seeds=[$seed];
$state=pca_initial($seeds);
check(count($state['records'])===1,'reference seed initialized');
$valid=fn($id)=>in_array($id,[11,12],true);
$gm=fn($s,$a,$b)=>pca_apply($s,$a,$b,1,true,false,$seeds,$valid);
$player=fn($s,$a,$b,$id)=>pca_apply($s,$a,$b,$id,false,true,$seeds,$valid);
deny(fn()=>pca_role_guard(0,false,false,'get'),403,'anonymous access forbidden');
deny(fn()=>pca_role_guard(9,false,false,'get'),403,'unassigned WordPress user forbidden');
deny(fn()=>pca_role_guard(11,false,true,'gm_replace'),403,'player cannot mutate shared library');
deny(fn()=>pca_role_guard(11,false,true,'gm_assign'),403,'player cannot assign ownership');
deny(fn()=>pca_role_guard(11,false,true,'gm_grant'),403,'player cannot grant advance');
deny(fn()=>pca_role_guard(11,false,true,'gm_review'),403,'player cannot approve advance');
$state=$gm($state,'gm_replace',['records'=>[hero('hero-a','Hero A'),hero('hero-b','Hero B')]]);
check(count($state['records'])===3,'shared record creation preserves seed NPC');
deny(fn()=>$gm($state,'gm_replace',['records'=>[hero('hero-a','A'),hero('hero-a','B')]]),400,'duplicate IDs rejected');
deny(fn()=>$gm($state,'gm_assign',['id'=>'hero-a','owner'=>99]),400,'reject nonexistent or nonplayer account');
deny(fn()=>$gm($state,'gm_grant',['id'=>'hero-a','enabled'=>true]),400,'cannot grant unassigned hero');
$state=$gm($state,'gm_assign',['id'=>'hero-a','owner'=>11]);
$state=$gm($state,'gm_assign',['id'=>'hero-b','owner'=>12]);
$a=pca_player_view($state,11);$b=pca_player_view($state,12);
check(count($a['records'])===1&&$a['records'][0]['name']==='Hero A','player A sees only Hero A');
check(count($b['records'])===1&&$b['records'][0]['name']==='Hero B','player B sees only Hero B');
check(!isset($a['records'][0]['notes'],$a['records'][0]['encounter'],$a['assignments']),'player response omits GM fields and assignments');
check(count(pca_player_view($state,13)['records'])===0,'unassigned player sees no Heroes');
$proposal=['id'=>'hero-a','type'=>'Edge','details'=>'Take an original Edge after manual review.'];
deny(fn()=>$player($state,'player_request',$proposal,12),403,'player B cannot submit on Hero A');
deny(fn()=>$player($state,'player_request',$proposal,11),403,'no unauthorized Advance');
$state=$gm($state,'gm_grant',['id'=>'hero-a','enabled'=>true]);
check(pca_player_view($state,11)['grants']['hero-a']===true,'GM authorization visible to owner');
check(!isset(pca_player_view($state,12)['grants']['hero-a']),'grant not visible to other player');
$state=$player($state,'player_request',$proposal,11);
check($state['grants']['hero-a']===false&&$state['requests']['hero-a']['status']==='pending','advance authorization consumed once');
deny(fn()=>$player($state,'player_request',$proposal,11),403,'cannot submit advance twice');
deny(fn()=>$gm($state,'gm_assign',['id'=>'hero-a','owner'=>12]),409,'cannot reassign during pending review');
deny(fn()=>$gm($state,'gm_grant',['id'=>'hero-a','enabled'=>true]),409,'cannot grant second advance during review');
deny(fn()=>$gm($state,'gm_review',['id'=>'hero-a','decision'=>'applied']),400,'cannot mark applied without updating advance count');
$record=$state['records'][pca_record_index($state,'hero-a')];$record['advances']=1;$record['edges']='Test Edge';
$state=$gm($state,'gm_replace',['records'=>[$record,$state['records'][pca_record_index($state,'hero-b')]]]);
$state=$gm($state,'gm_review',['id'=>'hero-a','decision'=>'applied','response'=>'Approved after review.']);
check($state['requests']['hero-a']['status']==='applied','GM completes reviewed advance');
check(str_contains($state['records'][pca_record_index($state,'hero-a')]['history'],'Advance 1'),'review recorded in history');
check(pca_player_view($state,11)['requests']['hero-a']['response']==='Approved after review.','owner sees feedback');
$state=$gm($state,'gm_grant',['id'=>'hero-a','enabled'=>true]);
$state=$gm($state,'gm_grant',['id'=>'hero-a','enabled'=>false]);
deny(fn()=>$player($state,'player_request',$proposal,11),403,'revoked grant cannot be used');
$state=$gm($state,'gm_assign',['id'=>'hero-a','owner'=>12]);
check(count(pca_player_view($state,11)['records'])===0,'previous owner immediately loses access');
check(count(pca_player_view($state,12)['records'])===2,'new owner sees reassigned Hero');
deny(fn()=>$gm($state,'gm_replace',['records'=>[hero('__proto__','Invalid')]]),400,'unsafe record identifier rejected');
deny(fn()=>$gm($state,'gm_replace',['records'=>[array_replace(hero('hero-a','Invalid'),['attributes'=>['d4']])]]),400,'malformed attributes rejected');
deny(fn()=>$gm($state,'gm_replace',['records'=>[array_replace(hero('hero-a','Invalid'),['advances'=>-1])]]),400,'invalid advance count rejected');
echo "$n successful policy checks.\n";


require __DIR__.'/../pellucidar-campaign/site.php';
check(pca_site_access('public',false,false),'public homepage available anonymously');
check(!pca_site_access('gm',false,false),'anonymous denied GM book and artwork');
check(!pca_site_access('gm',false,true),'player denied GM book and artwork');
check(pca_site_access('gm',true,false),'GM can access GM resources');
check(!pca_site_access('atlas',false,false),'guest denied atlas');
check(pca_site_access('atlas',false,true),'player permitted player-facing atlas');
check(pca_site_access('atlas',true,false),'GM permitted atlas');
check(!pca_site_access('unknown',true,true),'unknown access class fails closed');
function wp_unslash($v){return stripslashes($v);}
function home_url($v){return 'https://example.test'.$v;}
$_GET=[]; $_SERVER['REQUEST_URI']='/';
check(pca_site_request()==='index.html','root renders campaign homepage');
$_GET=['pellucidar'=>'1'];$_SERVER['REQUEST_URI']='/?pellucidar=1';
check(pca_site_request()===null,'existing character portal not intercepted');
$_GET=[];$_SERVER['REQUEST_URI']='/bestiary.html';
check(pca_site_request()==='bestiary.html','legacy clean book URL routed');
$_GET=['pellucidar_site'=>'bestiary-art/B001.jpg'];$_SERVER['REQUEST_URI']='/?pellucidar_site=bestiary-art/B001.jpg';
check(pca_site_request()==='bestiary-art/B001.jpg','exact asset route');
$_GET=['pellucidar_site'=>['x']];check(pca_site_request()==='__invalid__','array query rejected');
$_GET=[];$_SERVER['REQUEST_URI']='/wp-admin/';
check(pca_site_request()===null,'WordPress administration unaffected');
echo "$n successful policy checks, including reference access.\n";
