// Tiny runtime for the canvas components: templates + state, no build step.
(function(){
  var app=document.getElementById('app'), styleEl=document.getElementById('dc-style');
  var fns=[], comp=null, view=null, queued=false;
  window.__dc=function(i,e){var f=fns[i]; if(f) return f(e);};
  window.DCLogic=function(props){this.props=props||{};this.state={};};
  DCLogic.prototype.setState=function(u){
    Object.assign(this.state, typeof u==='function'?u(this.state,this.props):u);
    if(!queued){queued=true;requestAnimationFrame(function(){queued=false;render();});}
  };
  function get(expr,scope){
    expr=expr.trim();
    if(expr==='true')return true; if(expr==='false')return false;
    if(/^-?\d+(\.\d+)?$/.test(expr))return Number(expr);
    var cur=scope, parts=expr.split('.');
    for(var i=0;i<parts.length;i++){ if(cur==null)return ''; cur=cur[parts[i]]; }
    return cur==null?'':cur;
  }
  function esc(v){return String(v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');}
  function holes(t,scope){
    return t.replace(/\{\{([\s\S]*?)\}\}/g,function(_,e){
      var v=get(e,scope);
      if(typeof v==='function'){fns.push(v);return '__dc('+(fns.length-1)+',event)';}
      if(typeof v==='boolean'||typeof v==='object')return '';
      return String(v);
    });
  }
  // Parse sc-for / sc-if into a tree (nesting-aware).
  function parse(src){
    var re=/<sc-(for|if)\b([^>]*)>|<\/sc-(for|if)>/g, root={kids:[]}, stack=[root], last=0, m;
    while((m=re.exec(src))){
      var top=stack[stack.length-1];
      if(m.index>last)top.kids.push(src.slice(last,m.index));
      if(m[1]){
        var a=m[2], node={type:m[1],kids:[]};
        if(m[1]==='for'){node.list=(a.match(/list="\{\{([^}]*)\}\}"/)||[])[1];node.as=(a.match(/as="(\w+)"/)||[])[1];}
        else node.value=(a.match(/value="\{\{([^}]*)\}\}"/)||[])[1];
        top.kids.push(node);stack.push(node);
      } else if(stack.length>1) stack.pop();
      last=re.lastIndex;
    }
    if(last<src.length)stack[stack.length-1].kids.push(src.slice(last));
    return root;
  }
  function out(node,scope){
    var s='';
    node.kids.forEach(function(k){
      if(typeof k==='string'){s+=holes(k,scope);return;}
      if(k.type==='if'){ if(get(k.value,scope)) s+=out(k,scope); return; }
      var lst=get(k.list,scope)||[];
      for(var i=0;i<lst.length;i++){var sc=Object.create(scope);sc[k.as]=lst[i];s+=out(k,sc);}
    });
    return s;
  }
  // Minimal DOM morph so videos and focus survive re-renders.
  function morph(a,b){
    if(a.nodeType!==b.nodeType||a.nodeName!==b.nodeName){a.parentNode.replaceChild(b,a);return;}
    if(a.nodeType===3){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return;}
    if(a.nodeType!==1)return;
    var i,at;
    for(i=a.attributes.length-1;i>=0;i--){at=a.attributes[i].name;if(!b.hasAttribute(at))a.removeAttribute(at);}
    for(i=0;i<b.attributes.length;i++){at=b.attributes[i];if(a.getAttribute(at.name)!==at.value)a.setAttribute(at.name,at.value);}
    if(a.nodeName==='VIDEO')return;
    var ak=Array.prototype.slice.call(a.childNodes), bk=Array.prototype.slice.call(b.childNodes);
    for(i=0;i<bk.length;i++){ if(i<ak.length)morph(ak[i],bk[i]); else a.appendChild(bk[i]); }
    for(i=bk.length;i<ak.length;i++)a.removeChild(ak[i]);
  }
  var tree=null;
  function render(){
    fns=[];
    var vals=comp.renderVals()||{};
    var scope=Object.assign({},comp.props,vals);
    var html=out(tree,scope);
    var tmp=document.createElement('div');tmp.innerHTML=html;
    if(!app.firstChild){app.innerHTML='';while(tmp.firstChild)app.appendChild(tmp.firstChild);}
    else morph(app,(function(){var d=document.createElement('div');d.id='app';while(tmp.firstChild)d.appendChild(tmp.firstChild);return d;})());
  }
  function mount(key){
    if(view===key)return; view=key;
    var V=window.VIEWS[key];
    styleEl.textContent=V.style;
    tree=parse(V.body);
    var Cls=(new Function('DCLogic','return ('+V.code.replace(/^\s*class Component/,'class')+')'))(DCLogic);
    comp=new Cls(Object.assign({},V.props));
    app.innerHTML='';
    render();
    if(comp.componentDidMount)comp.componentDidMount();
    if(location.hash){var t=document.getElementById(location.hash.slice(1));if(t)t.scrollIntoView();}
  }
  var mq=window.matchMedia('(max-width: 720px)');
  function pick(){mount(mq.matches?'mobile':'desktop');}
  mq.addEventListener?mq.addEventListener('change',pick):mq.addListener(pick);
  pick();
})();
