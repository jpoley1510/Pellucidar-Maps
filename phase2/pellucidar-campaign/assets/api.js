(() => {
    'use strict';
    const cfg=window.PCA_CONFIG;
    let current=null, busy=false;
    async function command(action, fields={}) {
        if (busy) throw Error('A campaign request is already running.');
        busy=true;
        try {
            const body=new URLSearchParams({action:'pca_rpc',nonce:cfg.nonce,payload:JSON.stringify({command:action,revision:current?.revision??null,...fields})});
            const res=await fetch(cfg.ajax,{method:'POST',body,credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'}});
            let payload;
            try { payload=await res.json(); } catch { throw Error('Unable to read the campaign response. Sign in again or contact the GM.'); }
            if (!res.ok || payload.success!==true) throw Error(payload.data?.message||'Campaign request failed.');
            if (!payload.data || payload.data.role!==cfg.role || !Number.isSafeInteger(payload.data.revision)) throw Error('Unexpected campaign response. Reload the page.');
            current=payload.data;
            return current;
        } finally {busy=false;}
    }
    window.PCA={command,get current(){return current},get busy(){return busy}};
})();
