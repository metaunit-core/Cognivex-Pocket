'use strict';
module.exports=(Base,nodes)=>{
  const descendants=node=>node.children.flatMap(child=>[child,...descendants(child)]);
  const decode=text=>text.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
  class Node extends Base {
    constructor(tag){super(tag);this.tagName=tag.toUpperCase();this.hidden=false;this.className='';}
    get isConnected(){let node=this;while(node.parentElement)node=node.parentElement;return node.tag==='body';}
    click(){if(!this.disabled)return this.fire('click');}
    get classList(){const current=()=>this.className.split(/\s+/).filter(Boolean),set=values=>{this.className=[...new Set(values)].join(' ');};return {add:(...values)=>set([...current(),...values]),remove:(...values)=>set(current().filter(value=>!values.includes(value))),contains:value=>current().includes(value),replace:(before,after)=>set(current().map(value=>value===before?after:value)),toggle:(value,force)=>{const enabled=force??!current().includes(value);set(enabled?[...current(),value]:current().filter(item=>item!==value));return enabled;}};}
    get firstElementChild(){return this.children[0];}get lastElementChild(){return this.children.at(-1);}get firstChild(){return this.children[0];}get lastChild(){return this.children.at(-1);}get childNodes(){return this.children;}
    get nextElementSibling(){return this.parentElement?.children[this.parentElement.children.indexOf(this)+1];}
    focus(){super.focus?.();}select(){super.select?.();}getAttribute(name){return this[name]??null;}
    close(){this.open=false;}showModal(){this.open=true;}
    remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(child=>child!==this);this.parentElement=null;}
    insertBefore(node,next){node.remove();const index=this.children.indexOf(next);node.parentElement=this;if(index<0)this.children.push(node);else this.children.splice(index,0,node);return node;}
    replaceWith(...values){const parent=this.parentElement;if(!parent)return;for(const value of values)parent.insertBefore(value,this);this.remove();}
    after(...values){const parent=this.parentElement;if(!parent)return;const next=parent.children[parent.children.indexOf(this)+1];for(const value of values)parent.insertBefore(value,next);}
    before(...values){const parent=this.parentElement;if(parent)for(const value of values)parent.insertBefore(value,this);}
    cloneNode(deep=false){const copy=new Node(this.tag);for(const key of ['id','className','hidden','value'])copy[key]=this[key];copy._textContent=this._textContent||'';if(deep)copy.append(...this.children.map(child=>child.cloneNode(true)));return copy;}
    matches(selector){let token=selector;const attributes=[...token.matchAll(/\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]/g)];token=token.replace(/\[[^\]]+\]/g,'');if(attributes.some(([,key,value])=>value===undefined?this[key]===undefined:String(this[key])!==value))return false;const tag=token.match(/^[a-z][\w-]*/i)?.[0];if(tag&&this.tag!==tag.toLowerCase())return false;const id=token.match(/#([\w-]+)/)?.[1];if(id&&this.id!==id)return false;return [...token.matchAll(/\.([\w-]+)/g)].every(([,value])=>this.classList.contains(value));}
    querySelectorAll(selector){const root=this;return descendants(this).filter(node=>selector.split(',').some(branch=>{const parts=branch.trim().split(/\s*(>)\s*|\s+/).filter(Boolean);let candidate=node,index=parts.length-1;if(!candidate.matches(parts[index--]))return false;while(index>=0){const direct=parts[index]==='>';if(direct)index--;const token=parts[index--];candidate=candidate.parentElement;if(token===':scope'){if(direct)return candidate===root;while(candidate&&candidate!==root)candidate=candidate.parentElement;return candidate===root;}if(direct){if(!candidate?.matches(token))return false;}else{while(candidate&&candidate!==root&&!candidate.matches(token))candidate=candidate.parentElement;if(!candidate?.matches(token))return false;}}return true;}));}
    querySelector(selector){return this.querySelectorAll(selector)[0];}
    closest(selector){let node=this;while(node){if(selector.split(',').some(branch=>node.matches(branch.trim())))return node;node=node.parentElement;}return null;}
    set innerHTML(html){this.replaceChildren();this.textContent='';const stack=[this],voidTags=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);for(const token of html.match(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g)||[]){if(token.startsWith('<!--')||token.startsWith('<!'))continue;if(token.startsWith('</')){if(stack.length>1)stack.pop();continue;}if(token.startsWith('<')){const tag=token.match(/^<([\w-]+)/)?.[1];if(!tag)continue;const child=new Node(tag);for(const [,key,double,single,bare]of token.slice(tag.length+1,-1).matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)){const value=decode(double??single??bare??'');if(key==='class')child.className=value;else child[key]=['hidden','disabled','open','readonly'].includes(key)?true:value;}if(child.id)nodes[child.id]=child;stack.at(-1).append(child);if(!voidTags.has(tag)&&!token.endsWith('/>'))stack.push(child);}else stack.at(-1)._textContent+=decode(token).trim();}}
  }
  return Node;
};
