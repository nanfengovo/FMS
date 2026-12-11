import{M as e,k as t,y as n}from"./vue.runtime.esm-bundler-BULczL5Q.js";import{$ as r,Ct as i,Gn as a,Jn as o,Kn as s,X as c,Xn as l,Yn as u,gt as d,ht as f,qn as p}from"./Select-B5kRESws.js";import{n as m,r as h}from"./RadioGroup-CEqzwvDj.js";import{f as g}from"./index-Cvl7O__k.js";var _=s(`radio`,`
 line-height: var(--n-label-line-height);
 outline: none;
 position: relative;
 user-select: none;
 -webkit-user-select: none;
 display: inline-flex;
 align-items: flex-start;
 flex-wrap: nowrap;
 font-size: var(--n-font-size);
 word-break: break-word;
`,[o(`checked`,[p(`dot`,`
 background-color: var(--n-color-active);
 `)]),p(`dot-wrapper`,`
 position: relative;
 flex-shrink: 0;
 flex-grow: 0;
 width: var(--n-radio-size);
 `),s(`radio-input`,`
 position: absolute;
 border: 0;
 width: 0;
 height: 0;
 opacity: 0;
 margin: 0;
 `),p(`dot`,`
 position: absolute;
 top: 50%;
 left: 0;
 transform: translateY(-50%);
 height: var(--n-radio-size);
 width: var(--n-radio-size);
 background: var(--n-color);
 box-shadow: var(--n-box-shadow);
 border-radius: 50%;
 transition:
 background-color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier);
 `,[a(`&::before`,`
 content: "";
 opacity: 0;
 position: absolute;
 left: 4px;
 top: 4px;
 height: calc(100% - 8px);
 width: calc(100% - 8px);
 border-radius: 50%;
 transform: scale(.8);
 background: var(--n-dot-color-active);
 transition: 
 opacity .3s var(--n-bezier),
 background-color .3s var(--n-bezier),
 transform .3s var(--n-bezier);
 `),o(`checked`,{boxShadow:`var(--n-box-shadow-active)`},[a(`&::before`,`
 opacity: 1;
 transform: scale(1);
 `)])]),p(`label`,`
 color: var(--n-text-color);
 padding: var(--n-label-padding);
 font-weight: var(--n-label-font-weight);
 display: inline-block;
 transition: color .3s var(--n-bezier);
 `),u(`disabled`,`
 cursor: pointer;
 `,[a(`&:hover`,[p(`dot`,{boxShadow:`var(--n-box-shadow-hover)`})]),o(`focus`,[a(`&:not(:active)`,[p(`dot`,{boxShadow:`var(--n-box-shadow-focus)`})])])]),o(`disabled`,`
 cursor: not-allowed;
 `,[p(`dot`,{boxShadow:`var(--n-box-shadow-disabled)`,backgroundColor:`var(--n-color-disabled)`},[a(`&::before`,{backgroundColor:`var(--n-dot-color-disabled)`}),o(`checked`,`
 opacity: 1;
 `)]),p(`label`,{color:`var(--n-text-color-disabled)`}),s(`radio-input`,`
 cursor: not-allowed;
 `)])]),v=t({name:`Radio`,props:Object.assign(Object.assign({},c.props),m),setup(e){let t=h(e),i=c(`Radio`,`-radio`,_,g,e,t.mergedClsPrefix),a=n(()=>{let{mergedSize:{value:e}}=t,{common:{cubicBezierEaseInOut:n},self:{boxShadow:r,boxShadowActive:a,boxShadowDisabled:o,boxShadowFocus:s,boxShadowHover:c,color:u,colorDisabled:d,colorActive:f,textColor:p,textColorDisabled:m,dotColorActive:h,dotColorDisabled:g,labelPadding:_,labelLineHeight:v,labelFontWeight:y,[l(`fontSize`,e)]:b,[l(`radioSize`,e)]:x}}=i.value;return{"--n-bezier":n,"--n-label-line-height":v,"--n-label-font-weight":y,"--n-box-shadow":r,"--n-box-shadow-active":a,"--n-box-shadow-disabled":o,"--n-box-shadow-focus":s,"--n-box-shadow-hover":c,"--n-color":u,"--n-color-active":f,"--n-color-disabled":d,"--n-dot-color-active":h,"--n-dot-color-disabled":g,"--n-font-size":b,"--n-radio-size":x,"--n-text-color":p,"--n-text-color-disabled":m,"--n-label-padding":_}}),{inlineThemeDisabled:o,mergedClsPrefixRef:s,mergedRtlRef:u}=d(e),p=r(`Radio`,u,s),m=o?f(`radio`,n(()=>t.mergedSize.value[0]),a,e):void 0;return Object.assign(t,{rtlEnabled:p,cssVars:o?void 0:a,themeClass:m?.themeClass,onRender:m?.onRender})},render(){let{$slots:t,mergedClsPrefix:n,onRender:r,label:a}=this;return r?.(),e(`label`,{class:[`${n}-radio`,this.themeClass,this.rtlEnabled&&`${n}-radio--rtl`,this.mergedDisabled&&`${n}-radio--disabled`,this.renderSafeChecked&&`${n}-radio--checked`,this.focus&&`${n}-radio--focus`],style:this.cssVars},e(`div`,{class:`${n}-radio__dot-wrapper`},`\xA0`,e(`div`,{class:[`${n}-radio__dot`,this.renderSafeChecked&&`${n}-radio__dot--checked`]}),e(`input`,{ref:`inputRef`,type:`radio`,class:`${n}-radio-input`,value:this.value,name:this.mergedName,checked:this.renderSafeChecked,disabled:this.mergedDisabled,onChange:this.handleRadioInputChange,onFocus:this.handleRadioInputFocus,onBlur:this.handleRadioInputBlur})),i(t.default,t=>!t&&!a?null:e(`div`,{ref:`labelRef`,class:`${n}-radio__label`},t||a)))}});export{v as t};