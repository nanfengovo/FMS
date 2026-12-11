import{C as e,Ct as t,D as n,E as r,Et as i,H as a,J as o,K as s,M as c,R as l,S as u,V as d,b as f,ft as p,k as m,m as h,mt as g,n as _,rt as v,tt as y,x as b,y as x,yt as S}from"./vue.runtime.esm-bundler-BULczL5Q.js";import{P as C,a as w}from"./router-CcJ_FwRQ.js";import{t as T}from"./fms-1GXGSb8T.js";import{At as E,Gn as D,Ht as O,Jn as k,Kn as A,L as j,Qn as M,Qt as N,X as ee,Xt as te,Yt as P,Zn as ne,cn as F,gt as I,ht as L,i as R,mn as z,mt as re,pn as B,qn as V,sn as ie,t as ae,w as H,xt as U}from"./Select-B5kRESws.js";import{t as W}from"./FormItem-C4O9EsWe.js";import{t as G}from"./Input-CT8Pkivm.js";import{t as K}from"./Form-BIXX0z3E.js";import{a as q}from"./index-Cvl7O__k.js";import{T as J,w as oe}from"./fms-display-RztGpw0X.js";import{t as se}from"./simulation-3w0d572K.js";import{t as Y}from"./map-CsZ_HFlU.js";function ce(e){let{railColor:t,primaryColor:n,baseColor:r,cardColor:i,modalColor:a,popoverColor:o,borderRadius:s,fontSize:c,opacityDisabled:l}=e;return Object.assign(Object.assign({},q),{fontSize:c,markFontSize:c,railColor:t,railColorHover:t,fillColor:n,fillColorHover:n,opacityDisabled:l,handleColor:`#FFF`,dotColor:i,dotColorModal:a,dotColorPopover:o,handleBoxShadow:`0 1px 4px 0 rgba(0, 0, 0, 0.3), inset 0 0 1px 0 rgba(0, 0, 0, 0.05)`,handleBoxShadowHover:`0 1px 4px 0 rgba(0, 0, 0, 0.3), inset 0 0 1px 0 rgba(0, 0, 0, 0.05)`,handleBoxShadowActive:`0 1px 4px 0 rgba(0, 0, 0, 0.3), inset 0 0 1px 0 rgba(0, 0, 0, 0.05)`,handleBoxShadowFocus:`0 1px 4px 0 rgba(0, 0, 0, 0.3), inset 0 0 1px 0 rgba(0, 0, 0, 0.05)`,indicatorColor:`rgba(0, 0, 0, .85)`,indicatorBoxShadow:`0 2px 8px 0 rgba(0, 0, 0, 0.12)`,indicatorTextColor:r,indicatorBorderRadius:s,dotBorder:`2px solid ${t}`,dotBorderActive:`2px solid ${n}`,dotBoxShadow:``})}var le={name:`Slider`,common:j,self:ce},ue=D([A(`slider`,`
 display: block;
 padding: calc((var(--n-handle-size) - var(--n-rail-height)) / 2) 0;
 position: relative;
 z-index: 0;
 width: 100%;
 cursor: pointer;
 user-select: none;
 -webkit-user-select: none;
 `,[k(`reverse`,[A(`slider-handles`,[A(`slider-handle-wrapper`,`
 transform: translate(50%, -50%);
 `)]),A(`slider-dots`,[A(`slider-dot`,`
 transform: translateX(50%, -50%);
 `)]),k(`vertical`,[A(`slider-handles`,[A(`slider-handle-wrapper`,`
 transform: translate(-50%, -50%);
 `)]),A(`slider-marks`,[A(`slider-mark`,`
 transform: translateY(calc(-50% + var(--n-dot-height) / 2));
 `)]),A(`slider-dots`,[A(`slider-dot`,`
 transform: translateX(-50%) translateY(0);
 `)])])]),k(`vertical`,`
 box-sizing: content-box;
 padding: 0 calc((var(--n-handle-size) - var(--n-rail-height)) / 2);
 width: var(--n-rail-width-vertical);
 height: 100%;
 `,[A(`slider-handles`,`
 top: calc(var(--n-handle-size) / 2);
 right: 0;
 bottom: calc(var(--n-handle-size) / 2);
 left: 0;
 `,[A(`slider-handle-wrapper`,`
 top: unset;
 left: 50%;
 transform: translate(-50%, 50%);
 `)]),A(`slider-rail`,`
 height: 100%;
 `,[V(`fill`,`
 top: unset;
 right: 0;
 bottom: unset;
 left: 0;
 `)]),k(`with-mark`,`
 width: var(--n-rail-width-vertical);
 margin: 0 32px 0 8px;
 `),A(`slider-marks`,`
 top: calc(var(--n-handle-size) / 2);
 right: unset;
 bottom: calc(var(--n-handle-size) / 2);
 left: 22px;
 font-size: var(--n-mark-font-size);
 `,[A(`slider-mark`,`
 transform: translateY(50%);
 white-space: nowrap;
 `)]),A(`slider-dots`,`
 top: calc(var(--n-handle-size) / 2);
 right: unset;
 bottom: calc(var(--n-handle-size) / 2);
 left: 50%;
 `,[A(`slider-dot`,`
 transform: translateX(-50%) translateY(50%);
 `)])]),k(`disabled`,`
 cursor: not-allowed;
 opacity: var(--n-opacity-disabled);
 `,[A(`slider-handle`,`
 cursor: not-allowed;
 `)]),k(`with-mark`,`
 width: 100%;
 margin: 8px 0 32px 0;
 `),D(`&:hover`,[A(`slider-rail`,{backgroundColor:`var(--n-rail-color-hover)`},[V(`fill`,{backgroundColor:`var(--n-fill-color-hover)`})]),A(`slider-handle`,{boxShadow:`var(--n-handle-box-shadow-hover)`})]),k(`active`,[A(`slider-rail`,{backgroundColor:`var(--n-rail-color-hover)`},[V(`fill`,{backgroundColor:`var(--n-fill-color-hover)`})]),A(`slider-handle`,{boxShadow:`var(--n-handle-box-shadow-hover)`})]),A(`slider-marks`,`
 position: absolute;
 top: 18px;
 left: calc(var(--n-handle-size) / 2);
 right: calc(var(--n-handle-size) / 2);
 `,[A(`slider-mark`,`
 position: absolute;
 transform: translateX(-50%);
 white-space: nowrap;
 `)]),A(`slider-rail`,`
 width: 100%;
 position: relative;
 height: var(--n-rail-height);
 background-color: var(--n-rail-color);
 transition: background-color .3s var(--n-bezier);
 border-radius: calc(var(--n-rail-height) / 2);
 `,[V(`fill`,`
 position: absolute;
 top: 0;
 bottom: 0;
 border-radius: calc(var(--n-rail-height) / 2);
 transition: background-color .3s var(--n-bezier);
 background-color: var(--n-fill-color);
 `)]),A(`slider-handles`,`
 position: absolute;
 top: 0;
 right: calc(var(--n-handle-size) / 2);
 bottom: 0;
 left: calc(var(--n-handle-size) / 2);
 `,[A(`slider-handle-wrapper`,`
 outline: none;
 position: absolute;
 top: 50%;
 transform: translate(-50%, -50%);
 cursor: pointer;
 display: flex;
 `,[A(`slider-handle`,`
 height: var(--n-handle-size);
 width: var(--n-handle-size);
 border-radius: 50%;
 overflow: hidden;
 transition: box-shadow .2s var(--n-bezier), background-color .3s var(--n-bezier);
 background-color: var(--n-handle-color);
 box-shadow: var(--n-handle-box-shadow);
 `,[D(`&:hover`,`
 box-shadow: var(--n-handle-box-shadow-hover);
 `)]),D(`&:focus`,[A(`slider-handle`,`
 box-shadow: var(--n-handle-box-shadow-focus);
 `,[D(`&:hover`,`
 box-shadow: var(--n-handle-box-shadow-active);
 `)])])])]),A(`slider-dots`,`
 position: absolute;
 top: 50%;
 left: calc(var(--n-handle-size) / 2);
 right: calc(var(--n-handle-size) / 2);
 `,[k(`transition-disabled`,[A(`slider-dot`,`transition: none;`)]),A(`slider-dot`,`
 transition:
 border-color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier),
 background-color .3s var(--n-bezier);
 position: absolute;
 transform: translate(-50%, -50%);
 height: var(--n-dot-height);
 width: var(--n-dot-width);
 border-radius: var(--n-dot-border-radius);
 overflow: hidden;
 box-sizing: border-box;
 border: var(--n-dot-border);
 background-color: var(--n-dot-color);
 `,[k(`active`,`border: var(--n-dot-border-active);`)])])]),A(`slider-handle-indicator`,`
 font-size: var(--n-font-size);
 padding: 6px 10px;
 border-radius: var(--n-indicator-border-radius);
 color: var(--n-indicator-text-color);
 background-color: var(--n-indicator-color);
 box-shadow: var(--n-indicator-box-shadow);
 `,[H()]),A(`slider-handle-indicator`,`
 font-size: var(--n-font-size);
 padding: 6px 10px;
 border-radius: var(--n-indicator-border-radius);
 color: var(--n-indicator-text-color);
 background-color: var(--n-indicator-color);
 box-shadow: var(--n-indicator-box-shadow);
 `,[k(`top`,`
 margin-bottom: 12px;
 `),k(`right`,`
 margin-left: 12px;
 `),k(`bottom`,`
 margin-top: 12px;
 `),k(`left`,`
 margin-right: 12px;
 `),H()]),ne(A(`slider`,[A(`slider-dot`,`background-color: var(--n-dot-color-modal);`)])),M(A(`slider`,[A(`slider-dot`,`background-color: var(--n-dot-color-popover);`)]))]);function de(e){return window.TouchEvent&&e instanceof window.TouchEvent}function fe(){let e=new Map;return a(()=>{e.clear()}),[e,t=>n=>{e.set(t,n)}]}var pe=0,me=m({name:`Slider`,props:Object.assign(Object.assign({},ee.props),{to:N.propTo,defaultValue:{type:[Number,Array],default:0},marks:Object,disabled:{type:Boolean,default:void 0},formatTooltip:Function,keyboard:{type:Boolean,default:!0},min:{type:Number,default:0},max:{type:Number,default:100},step:{type:[Number,String],default:1},range:Boolean,value:[Number,Array],placement:String,showTooltip:{type:Boolean,default:void 0},tooltip:{type:Boolean,default:!0},vertical:Boolean,reverse:Boolean,"onUpdate:value":[Function,Array],onUpdateValue:[Function,Array],onDragstart:[Function],onDragend:[Function]}),slots:Object,setup(e){let{mergedClsPrefixRef:t,namespaceRef:n,inlineThemeDisabled:r}=I(e),i=ee(`Slider`,`-slider`,ue,le,e,t),a=g(null),[o,s]=fe(),[c,u]=fe(),f=g(new Set),p=re(e),{mergedDisabledRef:m}=p,h=x(()=>{let{step:t}=e;if(Number(t)<=0||t===`mark`)return 0;let n=t.toString(),r=0;return n.includes(`.`)&&(r=n.length-n.indexOf(`.`)-1),r}),_=g(e.defaultValue),v=F(S(e,`value`),_),b=x(()=>{let{value:t}=v;return(e.range?t:[t]).map(q)}),C=x(()=>b.value.length>2),w=x(()=>e.placement===void 0?e.vertical?`right`:`top`:e.placement),T=x(()=>{let{marks:t}=e;return t?Object.keys(t).map(Number.parseFloat):null}),D=g(-1),O=g(-1),k=g(-1),A=g(!1),j=g(!1),M=x(()=>{let{vertical:t,reverse:n}=e;return t?n?`top`:`bottom`:n?`right`:`left`}),te=x(()=>{if(C.value)return;let t=b.value,n=J(e.range?Math.min(...t):e.min),r=J(e.range?Math.max(...t):t[0]),{value:i}=M;return e.vertical?{[i]:`${n}%`,height:`${r-n}%`}:{[i]:`${n}%`,width:`${r-n}%`}}),P=x(()=>{let t=[],{marks:n}=e;if(n){let r=b.value.slice();r.sort((e,t)=>e-t);let{value:i}=M,{value:a}=C,{range:o}=e,s=a?()=>!1:e=>o?e>=r[0]&&e<=r[r.length-1]:e<=r[0];for(let e of Object.keys(n)){let r=Number(e);t.push({active:s(r),key:r,label:n[e],style:{[i]:`${J(r)}%`}})}}return t});function ne(e,t){let n=J(e),{value:r}=M;return{[r]:`${n}%`,zIndex:+(t===D.value)}}function R(t){return e.showTooltip||k.value===t||D.value===t&&A.value}function V(e){return A.value?!(D.value===e&&O.value===e):!0}function ae(e){var t;~e&&(D.value=e,(t=o.get(e))==null||t.focus())}function H(){c.forEach((e,t)=>{R(t)&&e.syncPosition()})}function U(t){let{"onUpdate:value":n,onUpdateValue:r}=e,{nTriggerFormInput:i,nTriggerFormChange:a}=p;r&&E(r,t),n&&E(n,t),_.value=t,i(),a()}function W(t){let{range:n}=e;if(n){if(Array.isArray(t)){let{value:e}=b;t.join()!==e.join()&&U(t)}}else Array.isArray(t)||b.value[0]!==t&&U(t)}function G(t,n){if(e.range){let e=b.value.slice();e.splice(n,1,t),W(e)}else W(t)}function K(t,n,r){let i=r!==void 0;r||=t-n>0?1:-1;let a=T.value||[],{step:o}=e;if(o===`mark`){let e=Y(t,a.concat(n),i?r:void 0);return e?e.value:n}if(o<=0)return n;let{value:s}=h,c;if(i){let e=Number((n/o).toFixed(s)),t=Math.floor(e),i=e>t?t:t-1,l=e<t?t:t+1;c=Y(n,[Number((i*o).toFixed(s)),Number((l*o).toFixed(s)),...a],r)}else{let e=se(t);c=Y(t,[...a,e])}return c?q(c.value):n}function q(t){return Math.min(e.max,Math.max(e.min,t))}function J(t){let{max:n,min:r}=e;return(t-r)/(n-r)*100}function oe(t){let{max:n,min:r}=e;return r+(n-r)*t}function se(t){let{step:n,min:r}=e;if(Number(n)<=0||n===`mark`)return t;let i=Math.round((t-r)/n)*n+r;return Number(i.toFixed(h.value))}function Y(e,t=T.value,n){if(!t?.length)return null;let r=null,i=-1;for(;++i<t.length;){let a=t[i]-e,o=Math.abs(a);(n===void 0||a*n>0)&&(r===null||o<r.distance)&&(r={index:i,distance:o,value:t[i]})}return r}function ce(t){let n=a.value;if(!n)return;let r=de(t)?t.touches[0]:t,i=n.getBoundingClientRect(),o;return o=e.vertical?(i.bottom-r.clientY)/i.height:(r.clientX-i.left)/i.width,e.reverse&&(o=1-o),oe(o)}function me(t){if(m.value||!e.keyboard)return;let{vertical:n,reverse:r}=e;switch(t.key){case`ArrowUp`:t.preventDefault(),X(n&&r?-1:1);break;case`ArrowRight`:t.preventDefault(),X(!n&&r?-1:1);break;case`ArrowDown`:t.preventDefault(),X(n&&r?1:-1);break;case`ArrowLeft`:t.preventDefault(),X(!n&&r?1:-1);break}}function X(t){let n=D.value;if(n===-1)return;let{step:r}=e,i=b.value[n];G(K(Number(r)<=0||r===`mark`?i:i+r*t,i,t>0?1:-1),n)}function he(t){if(m.value||!de(t)&&t.button!==pe)return;let n=ce(t);if(n===void 0)return;let r=b.value.slice(),i=e.range?Y(n,r)?.index??-1:0;i!==-1&&(t.preventDefault(),ae(i),ge(),G(K(n,b.value[i]),i))}function ge(){A.value||(A.value=!0,e.onDragstart&&E(e.onDragstart),z(`touchend`,document,$),z(`mouseup`,document,$),z(`touchmove`,document,Q),z(`mousemove`,document,Q))}function Z(){A.value&&(A.value=!1,e.onDragend&&E(e.onDragend),B(`touchend`,document,$),B(`mouseup`,document,$),B(`touchmove`,document,Q),B(`mousemove`,document,Q))}function Q(e){let{value:t}=D;if(!A.value||t===-1){Z();return}let n=ce(e);n!==void 0&&G(K(n,b.value[t]),t)}function $(){Z()}function _e(e){D.value=e,m.value||(k.value=e)}function ve(e){D.value===e&&(D.value=-1,Z()),k.value===e&&(k.value=-1)}function ye(e){k.value=e}function be(e){k.value===e&&(k.value=-1)}y(D,(e,t)=>void l(()=>O.value=t)),y(v,()=>{if(e.marks){if(j.value)return;j.value=!0,l(()=>{j.value=!1})}l(H)}),d(()=>{Z()});let xe=x(()=>{let{self:{markFontSize:e,railColor:t,railColorHover:n,fillColor:r,fillColorHover:a,handleColor:o,opacityDisabled:s,dotColor:c,dotColorModal:l,handleBoxShadow:u,handleBoxShadowHover:d,handleBoxShadowActive:f,handleBoxShadowFocus:p,dotBorder:m,dotBoxShadow:h,railHeight:g,railWidthVertical:_,handleSize:v,dotHeight:y,dotWidth:b,dotBorderRadius:x,fontSize:S,dotBorderActive:C,dotColorPopover:w},common:{cubicBezierEaseInOut:T}}=i.value;return{"--n-bezier":T,"--n-dot-border":m,"--n-dot-border-active":C,"--n-dot-border-radius":x,"--n-dot-box-shadow":h,"--n-dot-color":c,"--n-dot-color-modal":l,"--n-dot-color-popover":w,"--n-dot-height":y,"--n-dot-width":b,"--n-fill-color":r,"--n-fill-color-hover":a,"--n-font-size":S,"--n-handle-box-shadow":u,"--n-handle-box-shadow-active":f,"--n-handle-box-shadow-focus":p,"--n-handle-box-shadow-hover":d,"--n-handle-color":o,"--n-handle-size":v,"--n-opacity-disabled":s,"--n-rail-color":t,"--n-rail-color-hover":n,"--n-rail-height":g,"--n-rail-width-vertical":_,"--n-mark-font-size":e}}),Se=r?L(`slider`,void 0,xe,e):void 0,Ce=x(()=>{let{self:{fontSize:e,indicatorColor:t,indicatorBoxShadow:n,indicatorTextColor:r,indicatorBorderRadius:a}}=i.value;return{"--n-font-size":e,"--n-indicator-border-radius":a,"--n-indicator-box-shadow":n,"--n-indicator-color":t,"--n-indicator-text-color":r}}),we=r?L(`slider-indicator`,void 0,Ce,e):void 0;return{mergedClsPrefix:t,namespace:n,uncontrolledValue:_,mergedValue:v,mergedDisabled:m,mergedPlacement:w,isMounted:ie(),adjustedTo:N(e),dotTransitionDisabled:j,markInfos:P,isShowTooltip:R,shouldKeepTooltipTransition:V,handleRailRef:a,setHandleRefs:s,setFollowerRefs:u,fillStyle:te,getHandleStyle:ne,activeIndex:D,arrifiedValues:b,followerEnabledIndexSet:f,handleRailMouseDown:he,handleHandleFocus:_e,handleHandleBlur:ve,handleHandleMouseEnter:ye,handleHandleMouseLeave:be,handleRailKeyDown:me,indicatorCssVars:r?void 0:Ce,indicatorThemeClass:we?.themeClass,indicatorOnRender:we?.onRender,cssVars:r?void 0:xe,themeClass:Se?.themeClass,onRender:Se?.onRender}},render(){var e;let{mergedClsPrefix:t,themeClass:n,formatTooltip:r}=this;return(e=this.onRender)==null||e.call(this),c(`div`,{class:[`${t}-slider`,n,{[`${t}-slider--disabled`]:this.mergedDisabled,[`${t}-slider--active`]:this.activeIndex!==-1,[`${t}-slider--with-mark`]:this.marks,[`${t}-slider--vertical`]:this.vertical,[`${t}-slider--reverse`]:this.reverse}],style:this.cssVars,onKeydown:this.handleRailKeyDown,onMousedown:this.handleRailMouseDown,onTouchstart:this.handleRailMouseDown},c(`div`,{class:`${t}-slider-rail`},c(`div`,{class:`${t}-slider-rail__fill`,style:this.fillStyle}),this.marks?c(`div`,{class:[`${t}-slider-dots`,this.dotTransitionDisabled&&`${t}-slider-dots--transition-disabled`]},this.markInfos.map(e=>c(`div`,{key:e.key,class:[`${t}-slider-dot`,{[`${t}-slider-dot--active`]:e.active}],style:e.style}))):null,c(`div`,{ref:`handleRailRef`,class:`${t}-slider-handles`},this.arrifiedValues.map((e,n)=>{let i=this.isShowTooltip(n);return c(te,null,{default:()=>[c(P,null,{default:()=>c(`div`,{ref:this.setHandleRefs(n),class:`${t}-slider-handle-wrapper`,tabindex:this.mergedDisabled?-1:0,role:`slider`,"aria-valuenow":e,"aria-valuemin":this.min,"aria-valuemax":this.max,"aria-orientation":this.vertical?`vertical`:`horizontal`,"aria-disabled":this.disabled,style:this.getHandleStyle(e,n),onFocus:()=>{this.handleHandleFocus(n)},onBlur:()=>{this.handleHandleBlur(n)},onMouseenter:()=>{this.handleHandleMouseEnter(n)},onMouseleave:()=>{this.handleHandleMouseLeave(n)}},U(this.$slots.thumb,()=>[c(`div`,{class:`${t}-slider-handle`})]))}),this.tooltip&&c(O,{ref:this.setFollowerRefs(n),show:i,to:this.adjustedTo,enabled:this.showTooltip&&!this.range||this.followerEnabledIndexSet.has(n),teleportDisabled:this.adjustedTo===N.tdkey,placement:this.mergedPlacement,containerClass:this.namespace},{default:()=>c(_,{name:`fade-in-scale-up-transition`,appear:this.isMounted,css:this.shouldKeepTooltipTransition(n),onEnter:()=>{this.followerEnabledIndexSet.add(n)},onAfterLeave:()=>{this.followerEnabledIndexSet.delete(n)}},{default:()=>{var n;return i?((n=this.indicatorOnRender)==null||n.call(this),c(`div`,{class:[`${t}-slider-handle-indicator`,this.indicatorThemeClass,`${t}-slider-handle-indicator--${this.mergedPlacement}`],style:this.indicatorCssVars},typeof r==`function`?r(e):e)):null}})})]})})),this.marks?c(`div`,{class:`${t}-slider-marks`},this.markInfos.map(e=>c(`div`,{key:e.key,class:`${t}-slider-mark`,style:e.style},typeof e.label==`function`?e.label():e.label))):null))}}),X={class:`mb-4 flex gap-1 rounded-md bg-slate-100 p-1 dark:bg-white/5`},he=[`onClick`],ge={class:`mb-4 text-12px text-slate-500`},Z={class:`flex w-full items-center gap-3`},Q={class:`w-8 text-right font-mono text-xs font-semibold`},$={key:0,class:`mt-1 rounded-md bg-red-50 px-3 py-2 text-12px text-red-700 dark:bg-red-500/10 dark:text-red-300`},_e={class:`flex justify-end gap-2`},ve=m({__name:`TaskCreateDialog`,props:{show:{type:Boolean},kind:{default:`Transport`},targetNodeId:{default:null},vehicleId:{default:null}},emits:[`update:show`,`created`],setup(a,{emit:c}){let l=a,d=c,{checkPermission:m}=w(),_=Y(),S=se(),E=g(!1),D=g(``),O=p({kind:`Transport`,serial:``,vehicleId:``,sourceNodeId:``,targetNodeId:``,cargoId:``,priority:60}),k={ChargePoint:`充电点`,StandbyPoint:`待命点`,JobPoint:`作业工位`,PullOverPoint:`避让点`,Landmark:`地标`},A=x(()=>_.currentGraph?.nodes||[]);function j(e){return e.map(e=>({label:`${e.name&&e.name!==e.id?`${e.name}  ·  `:``}${e.id}  ·  ${k[e.type]||`站点`}`,value:e.id}))}let M=x(()=>{let e=e=>e===`JobPoint`?0:e===`StandbyPoint`?1:e===`PullOverPoint`?2:e===`ChargePoint`?3:4;return j([...A.value].sort((t,n)=>e(t.type)-e(n.type)))}),N=x(()=>j(A.value.filter(e=>e.type===`ChargePoint`))),ee=x(()=>O.kind===`Charge`?N.value:M.value),te=x(()=>[{label:`自动匹配最近的空闲车`,value:``},...S.vehicles.map(e=>({label:`${oe(e.id,S.vehicles)}  ·  ${J(e.status)}  ·  电量 ${Math.round(e.batteryPercent)}%`,value:e.id}))]),P=[{label:`搬运`,value:`Transport`,hint:`到起点取货，送到终点放货`},{label:`导航`,value:`Nav`,hint:`车辆直接开到指定站点`},{label:`充电`,value:`Charge`,hint:`开到充电点并充到 85%`}],ne=x(()=>P.find(e=>e.value===O.kind)?.hint||``);function F(){let e=A.value.filter(e=>e.type===`StandbyPoint`),t=A.value.filter(e=>e.type===`JobPoint`),n=t.length>=2?t:e.length>=2?e:A.value;!O.sourceNodeId&&n.length>0&&(O.sourceNodeId=n[0].id),O.targetNodeId||=(n.find(e=>e.id!==O.sourceNodeId)||A.value.find(e=>e.id!==O.sourceNodeId))?.id||``,O.kind===`Charge`&&(O.targetNodeId=A.value.find(e=>e.type===`ChargePoint`)?.id||O.targetNodeId)}y(()=>l.show,async e=>{e&&(D.value=``,_.currentGraph||await _.loadCurrentMap(),O.kind=l.kind,O.serial=`INT-${Date.now().toString().slice(-6)}`,O.vehicleId=l.vehicleId||``,O.cargoId=``,O.priority=60,O.sourceNodeId=``,O.targetNodeId=l.targetNodeId||``,F())},{immediate:!0}),y(()=>O.kind,e=>{if(e===`Charge`){let e=A.value.find(e=>e.type===`ChargePoint`);e&&(O.targetNodeId=e.id)}else A.value.find(e=>e.id===O.targetNodeId)?.type===`ChargePoint`&&(O.targetNodeId=``,F())});let I=x(()=>!(!O.targetNodeId||O.kind===`Transport`&&(!O.sourceNodeId||O.sourceNodeId===O.targetNodeId))),L=x(()=>O.kind===`Transport`&&O.sourceNodeId&&O.sourceNodeId===O.targetNodeId?`起点和终点不能是同一个站点`:``);async function z(){if(m(`Fms.Orders.Create`,`创建任务`)&&!(!I.value||E.value)){E.value=!0,D.value=``;try{let e=await T(`/api/fms/simulation/orders`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({orderType:O.kind,taskSerial:O.serial||null,priority:O.priority,vehicleId:O.vehicleId||null,sourceNodeId:O.kind===`Transport`?O.sourceNodeId:null,targetNodeId:O.targetNodeId,cargoId:O.kind===`Transport`&&O.cargoId||null})}),t=await e.json().catch(()=>({}));e.ok&&t.success?(window.$message?.success(`任务 ${t.orderSerial} 已下发`),d(`created`,{orderId:t.orderId,serial:t.orderSerial}),d(`update:show`,!1),S.refreshOrders().catch(()=>void 0)):D.value=t.error||t.message||`下发失败（${e.status}）`}catch(e){D.value=e?.message||`网络异常，请稍后重试`}finally{E.value=!1}}}return(c,l)=>{let p=G,m=W,g=ae,_=me,y=K,x=R,S=C;return s(),b(S,{show:a.show,preset:`card`,title:`新建任务`,style:{width:`520px`},"mask-closable":!E.value,"onUpdate:show":l[7]||=e=>d(`update:show`,e)},{footer:v(()=>[f(`div`,_e,[n(x,{size:`small`,disabled:E.value,onClick:l[6]||=e=>d(`update:show`,!1)},{default:v(()=>[...l[8]||=[r(`取消`,-1)]]),_:1},8,[`disabled`]),n(x,{type:`primary`,size:`small`,loading:E.value,disabled:!I.value,onClick:z},{default:v(()=>[...l[9]||=[r(`下发任务`,-1)]]),_:1},8,[`loading`,`disabled`])])]),default:v(()=>[f(`div`,X,[(s(),e(h,null,o(P,e=>f(`button`,{key:e.value,type:`button`,class:t([`h-8 flex-1 rounded text-13px font-medium transition-colors`,O.kind===e.value?`bg-white text-slate-900 shadow-sm dark:bg-[#1c2430] dark:text-white`:`text-slate-500 hover:text-slate-800 dark:hover:text-slate-200`]),onClick:t=>O.kind=e.value},i(e.label),11,he)),64))]),f(`p`,ge,i(ne.value),1),n(y,{"label-placement":`left`,"label-width":`84`,size:`small`},{default:v(()=>[n(m,{label:`任务编号`},{default:v(()=>[n(p,{value:O.serial,"onUpdate:value":l[0]||=e=>O.serial=e,placeholder:`留空自动生成`},null,8,[`value`])]),_:1}),n(m,{label:`执行车辆`},{default:v(()=>[n(g,{value:O.vehicleId,"onUpdate:value":l[1]||=e=>O.vehicleId=e,options:te.value,filterable:``},null,8,[`value`,`options`])]),_:1}),O.kind===`Transport`?(s(),b(m,{key:0,label:`取货起点`},{default:v(()=>[n(g,{value:O.sourceNodeId,"onUpdate:value":l[2]||=e=>O.sourceNodeId=e,options:M.value,filterable:``,placeholder:`选择站点`},null,8,[`value`,`options`])]),_:1})):u(``,!0),n(m,{label:O.kind===`Charge`?`充电点`:O.kind===`Nav`?`目标站点`:`放货终点`},{default:v(()=>[n(g,{value:O.targetNodeId,"onUpdate:value":l[3]||=e=>O.targetNodeId=e,options:ee.value,filterable:``,placeholder:`选择站点`},null,8,[`value`,`options`])]),_:1},8,[`label`]),O.kind===`Transport`?(s(),b(m,{key:1,label:`载具编码`},{default:v(()=>[n(p,{value:O.cargoId,"onUpdate:value":l[4]||=e=>O.cargoId=e,placeholder:`可选，例如 FOUP-8801`},null,8,[`value`])]),_:1})):u(``,!0),n(m,{label:`优先级`},{default:v(()=>[f(`div`,Z,[n(_,{value:O.priority,"onUpdate:value":l[5]||=e=>O.priority=e,min:1,max:100,class:`flex-1`},null,8,[`value`]),f(`span`,Q,i(O.priority),1)])]),_:1})]),_:1}),L.value||D.value?(s(),e(`div`,$,i(L.value||D.value),1)):u(``,!0)]),_:1},8,[`show`,`mask-closable`])}}});export{ve as t};