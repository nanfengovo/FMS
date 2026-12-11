import{M as e,P as t,k as n,mt as r,q as i,y as a,yt as o}from"./vue.runtime.esm-bundler-BULczL5Q.js";import{$ as s,At as c,Gn as l,Jn as u,Kn as d,X as f,Xn as p,Yn as m,an as h,cn as g,fn as _,gt as v,ht as y,kt as b,mt as x,qn as S}from"./Select-B5kRESws.js";import{t as C}from"./get-slot-GUiKev-r.js";import{f as w}from"./index-Cvl7O__k.js";var T={name:String,value:{type:[String,Number,Boolean],default:`on`},checked:{type:Boolean,default:void 0},defaultChecked:Boolean,disabled:{type:Boolean,default:void 0},label:String,size:String,onUpdateChecked:[Function,Array],"onUpdate:checked":[Function,Array],checkedValue:{type:Boolean,default:void 0}},E=h(`n-radio-group`);function D(e){let n=t(E,null),{mergedClsPrefixRef:i,mergedComponentPropsRef:a}=v(e),s=x(e,{mergedSize(t){let{size:r}=e;if(r!==void 0)return r;if(n){let{mergedSizeRef:{value:e}}=n;if(e!==void 0)return e}return t?t.mergedSize.value:a?.value?.Radio?.size||`medium`},mergedDisabled(t){return!!(e.disabled||n?.disabledRef.value||t?.disabled.value)}}),{mergedSizeRef:l,mergedDisabledRef:u}=s,d=r(null),f=r(null),p=r(e.defaultChecked),m=g(o(e,`checked`),p),h=_(()=>n?n.valueRef.value===e.value:m.value),y=_(()=>{let{name:t}=e;if(t!==void 0)return t;if(n)return n.nameRef.value}),b=r(!1);function S(){if(n){let{doUpdateValue:t}=n,{value:r}=e;c(t,r)}else{let{onUpdateChecked:t,"onUpdate:checked":n}=e,{nTriggerFormInput:r,nTriggerFormChange:i}=s;t&&c(t,!0),n&&c(n,!0),r(),i(),p.value=!0}}function C(){u.value||h.value||S()}function w(){C(),d.value&&(d.value.checked=h.value)}function T(){b.value=!1}function D(){b.value=!0}return{mergedClsPrefix:n?n.mergedClsPrefixRef:i,inputRef:d,labelRef:f,mergedName:y,mergedDisabled:u,renderSafeChecked:h,focus:b,mergedSize:l,handleRadioInputChange:w,handleRadioInputBlur:T,handleRadioInputFocus:D}}var O=d(`radio-group`,`
 display: inline-block;
 font-size: var(--n-font-size);
`,[S(`splitor`,`
 display: inline-block;
 vertical-align: bottom;
 width: 1px;
 transition:
 background-color .3s var(--n-bezier),
 opacity .3s var(--n-bezier);
 background: var(--n-button-border-color);
 `,[u(`checked`,{backgroundColor:`var(--n-button-border-color-active)`}),u(`disabled`,{opacity:`var(--n-opacity-disabled)`})]),u(`button-group`,`
 white-space: nowrap;
 height: var(--n-height);
 line-height: var(--n-height);
 `,[d(`radio-button`,{height:`var(--n-height)`,lineHeight:`var(--n-height)`}),S(`splitor`,{height:`var(--n-height)`})]),d(`radio-button`,`
 vertical-align: bottom;
 outline: none;
 position: relative;
 user-select: none;
 -webkit-user-select: none;
 display: inline-block;
 box-sizing: border-box;
 padding-left: 14px;
 padding-right: 14px;
 white-space: nowrap;
 transition:
 background-color .3s var(--n-bezier),
 opacity .3s var(--n-bezier),
 border-color .3s var(--n-bezier),
 color .3s var(--n-bezier);
 background: var(--n-button-color);
 color: var(--n-button-text-color);
 border-top: 1px solid var(--n-button-border-color);
 border-bottom: 1px solid var(--n-button-border-color);
 `,[d(`radio-input`,`
 pointer-events: none;
 position: absolute;
 border: 0;
 border-radius: inherit;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 opacity: 0;
 z-index: 1;
 `),S(`state-border`,`
 z-index: 1;
 pointer-events: none;
 position: absolute;
 box-shadow: var(--n-button-box-shadow);
 transition: box-shadow .3s var(--n-bezier);
 left: -1px;
 bottom: -1px;
 right: -1px;
 top: -1px;
 `),l(`&:first-child`,`
 border-top-left-radius: var(--n-button-border-radius);
 border-bottom-left-radius: var(--n-button-border-radius);
 border-left: 1px solid var(--n-button-border-color);
 `,[S(`state-border`,`
 border-top-left-radius: var(--n-button-border-radius);
 border-bottom-left-radius: var(--n-button-border-radius);
 `)]),l(`&:last-child`,`
 border-top-right-radius: var(--n-button-border-radius);
 border-bottom-right-radius: var(--n-button-border-radius);
 border-right: 1px solid var(--n-button-border-color);
 `,[S(`state-border`,`
 border-top-right-radius: var(--n-button-border-radius);
 border-bottom-right-radius: var(--n-button-border-radius);
 `)]),m(`disabled`,`
 cursor: pointer;
 `,[l(`&:hover`,[S(`state-border`,`
 transition: box-shadow .3s var(--n-bezier);
 box-shadow: var(--n-button-box-shadow-hover);
 `),m(`checked`,{color:`var(--n-button-text-color-hover)`})]),u(`focus`,[l(`&:not(:active)`,[S(`state-border`,{boxShadow:`var(--n-button-box-shadow-focus)`})])])]),u(`checked`,`
 background: var(--n-button-color-active);
 color: var(--n-button-text-color-active);
 border-color: var(--n-button-border-color-active);
 `),u(`disabled`,`
 cursor: not-allowed;
 opacity: var(--n-opacity-disabled);
 `)])]);function k(t,n,r){let i=[],a=!1;for(let o=0;o<t.length;++o){let s=t[o],c=s.type?.name;c===`RadioButton`&&(a=!0);let l=s.props;if(c!==`RadioButton`){i.push(s);continue}if(o===0)i.push(s);else{let t=i[i.length-1].props,a=n===t.value,o=t.disabled,c=n===l.value,u=l.disabled,d=(a?2:0)+ +!o,f=(c?2:0)+ +!u,p={[`${r}-radio-group__splitor--disabled`]:o,[`${r}-radio-group__splitor--checked`]:a},m={[`${r}-radio-group__splitor--disabled`]:u,[`${r}-radio-group__splitor--checked`]:c},h=d<f?m:p;i.push(e(`div`,{class:[`${r}-radio-group__splitor`,h]}),s)}}return{children:i,isButtonGroup:a}}var A=n({name:`RadioGroup`,props:Object.assign(Object.assign({},f.props),{name:String,value:[String,Number,Boolean],defaultValue:{type:[String,Number,Boolean],default:null},size:String,disabled:{type:Boolean,default:void 0},"onUpdate:value":[Function,Array],onUpdateValue:[Function,Array]}),setup(e){let t=r(null),{mergedSizeRef:n,mergedDisabledRef:l,nTriggerFormChange:u,nTriggerFormInput:d,nTriggerFormBlur:m,nTriggerFormFocus:h}=x(e),{mergedClsPrefixRef:_,inlineThemeDisabled:b,mergedRtlRef:S}=v(e),C=f(`Radio`,`-radio-group`,O,w,e,_),T=r(e.defaultValue),D=g(o(e,`value`),T);function k(t){let{onUpdateValue:n,"onUpdate:value":r}=e;n&&c(n,t),r&&c(r,t),T.value=t,u(),d()}function A(e){let{value:n}=t;n&&(n.contains(e.relatedTarget)||h())}function j(e){let{value:n}=t;n&&(n.contains(e.relatedTarget)||m())}i(E,{mergedClsPrefixRef:_,nameRef:o(e,`name`),valueRef:D,disabledRef:l,mergedSizeRef:n,doUpdateValue:k});let M=s(`Radio`,S,_),N=a(()=>{let{value:e}=n,{common:{cubicBezierEaseInOut:t},self:{buttonBorderColor:r,buttonBorderColorActive:i,buttonBorderRadius:a,buttonBoxShadow:o,buttonBoxShadowFocus:s,buttonBoxShadowHover:c,buttonColor:l,buttonColorActive:u,buttonTextColor:d,buttonTextColorActive:f,buttonTextColorHover:m,opacityDisabled:h,[p(`buttonHeight`,e)]:g,[p(`fontSize`,e)]:_}}=C.value;return{"--n-font-size":_,"--n-bezier":t,"--n-button-border-color":r,"--n-button-border-color-active":i,"--n-button-border-radius":a,"--n-button-box-shadow":o,"--n-button-box-shadow-focus":s,"--n-button-box-shadow-hover":c,"--n-button-color":l,"--n-button-color-active":u,"--n-button-text-color":d,"--n-button-text-color-hover":m,"--n-button-text-color-active":f,"--n-height":g,"--n-opacity-disabled":h}}),P=b?y(`radio-group`,a(()=>n.value[0]),N,e):void 0;return{selfElRef:t,rtlEnabled:M,mergedClsPrefix:_,mergedValue:D,handleFocusout:j,handleFocusin:A,cssVars:b?void 0:N,themeClass:P?.themeClass,onRender:P?.onRender}},render(){var t;let{mergedValue:n,mergedClsPrefix:r,handleFocusin:i,handleFocusout:a}=this,{children:o,isButtonGroup:s}=k(b(C(this)),n,r);return(t=this.onRender)==null||t.call(this),e(`div`,{onFocusin:i,onFocusout:a,ref:`selfElRef`,class:[`${r}-radio-group`,this.rtlEnabled&&`${r}-radio-group--rtl`,this.themeClass,s&&`${r}-radio-group--button-group`],style:this.cssVars},o)}});export{T as n,D as r,A as t};