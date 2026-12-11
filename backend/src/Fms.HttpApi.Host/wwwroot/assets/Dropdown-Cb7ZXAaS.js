import{B as e,L as t,M as n,P as r,V as i,ft as a,k as o,m as s,mt as c,n as l,pt as u,q as d,tt as f,y as p,yt as m}from"./vue.runtime.esm-bundler-BULczL5Q.js";import{$ as h,$t as g,A as _,At as v,Ct as y,Dt as b,Gn as x,Hn as S,Ht as C,It as w,Jn as T,Kn as E,L as D,Mt as O,P as k,Qn as A,Tt as j,W as M,X as N,Xn as P,Xt as F,Y as I,Yn as L,Yt as R,Zn as ee,_n as te,an as z,b as ne,cn as B,en as re,fn as V,gt as H,hn as ie,ht as U,mn as W,mt as ae,pn as G,q as oe,qn as K,rn as se,un as ce,v as q,vn as le,w as ue,x as de,y as J}from"./Select-B5kRESws.js";function fe(t={},n){let r=a({ctrl:!1,command:!1,win:!1,shift:!1,tab:!1}),{keydown:o,keyup:s}=t,c=e=>{switch(e.key){case`Control`:r.ctrl=!0;break;case`Meta`:r.command=!0,r.win=!0;break;case`Shift`:r.shift=!0;break;case`Tab`:r.tab=!0;break}o!==void 0&&Object.keys(o).forEach(t=>{if(t!==e.key)return;let n=o[t];if(typeof n==`function`)n(e);else{let{stop:t=!1,prevent:r=!1}=n;t&&e.stopPropagation(),r&&e.preventDefault(),n.handler(e)}})},l=e=>{switch(e.key){case`Control`:r.ctrl=!1;break;case`Meta`:r.command=!1,r.win=!1;break;case`Shift`:r.shift=!1;break;case`Tab`:r.tab=!1;break}s!==void 0&&Object.keys(s).forEach(t=>{if(t!==e.key)return;let n=s[t];if(typeof n==`function`)n(e);else{let{stop:t=!1,prevent:r=!1}=n;t&&e.stopPropagation(),r&&e.preventDefault(),n.handler(e)}})},d=()=>{(n===void 0||n.value)&&(W(`keydown`,document,c),W(`keyup`,document,l)),n!==void 0&&f(n,e=>{e?(W(`keydown`,document,c),W(`keyup`,document,l)):(G(`keydown`,document,c),G(`keyup`,document,l))})};return ce()?(e(d),i(()=>{(n===void 0||n.value)&&(G(`keydown`,document,c),G(`keyup`,document,l))})):d(),u(r)}function pe(e,t,n){if(!t)return e;let r=c(e.value),i=null;return f(e,e=>{i!==null&&window.clearTimeout(i),e===!0?n&&!n.value?r.value=!0:i=window.setTimeout(()=>{r.value=!0},t):r.value=!1}),r}function me(e){return t=>{t?e.value=t.$el:e.value=null}}function he(e,t=[],n){let r={};return Object.getOwnPropertyNames(e).forEach(n=>{t.includes(n)||(r[n]=e[n])}),Object.assign(r,n)}var ge=o({name:`ChevronRight`,render(){return n(`svg`,{viewBox:`0 0 16 16`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`},n(`path`,{d:`M5.64645 3.14645C5.45118 3.34171 5.45118 3.65829 5.64645 3.85355L9.79289 8L5.64645 12.1464C5.45118 12.3417 5.45118 12.6583 5.64645 12.8536C5.84171 13.0488 6.15829 13.0488 6.35355 12.8536L10.8536 8.35355C11.0488 8.15829 11.0488 7.84171 10.8536 7.64645L6.35355 3.14645C6.15829 2.95118 5.84171 2.95118 5.64645 3.14645Z`,fill:`currentColor`}))}}),_e={sizeSmall:`14px`,sizeMedium:`16px`,sizeLarge:`18px`,labelPadding:`0 8px`,labelFontWeight:`400`};function ve(e){let{baseColor:t,inputColorDisabled:n,cardColor:r,modalColor:i,popoverColor:a,textColorDisabled:o,borderColor:s,primaryColor:c,textColor2:l,fontSizeSmall:u,fontSizeMedium:d,fontSizeLarge:f,borderRadiusSmall:p,lineHeight:m}=e;return Object.assign(Object.assign({},_e),{labelLineHeight:m,fontSizeSmall:u,fontSizeMedium:d,fontSizeLarge:f,borderRadius:p,color:t,colorChecked:c,colorDisabled:n,colorDisabledChecked:n,colorTableHeader:r,colorTableHeaderModal:i,colorTableHeaderPopover:a,checkMarkColor:t,checkMarkColorDisabled:o,checkMarkColorDisabledChecked:o,border:`1px solid ${s}`,borderDisabled:`1px solid ${s}`,borderDisabledChecked:`1px solid ${s}`,borderChecked:`1px solid ${c}`,borderFocus:`1px solid ${c}`,boxShadowFocus:`0 0 0 2px ${te(c,{alpha:.3})}`,textColor:l,textColorDisabled:o})}var ye={name:`Checkbox`,common:D,self:ve},be=z(`n-checkbox-group`),xe=o({name:`CheckboxGroup`,props:{min:Number,max:Number,size:String,value:Array,defaultValue:{type:Array,default:null},disabled:{type:Boolean,default:void 0},"onUpdate:value":[Function,Array],onUpdateValue:[Function,Array],onChange:[Function,Array]},setup(e){let{mergedClsPrefixRef:t}=H(e),n=ae(e),{mergedSizeRef:r,mergedDisabledRef:i}=n,a=c(e.defaultValue),o=B(p(()=>e.value),a),s=p(()=>o.value?.length||0),l=p(()=>Array.isArray(o.value)?new Set(o.value):new Set);function u(t,r){let{nTriggerFormInput:i,nTriggerFormChange:s}=n,{onChange:c,"onUpdate:value":l,onUpdateValue:u}=e;if(Array.isArray(o.value)){let e=Array.from(o.value),n=e.findIndex(e=>e===r);t?~n||(e.push(r),u&&v(u,e,{actionType:`check`,value:r}),l&&v(l,e,{actionType:`check`,value:r}),i(),s(),a.value=e,c&&v(c,e)):~n&&(e.splice(n,1),u&&v(u,e,{actionType:`uncheck`,value:r}),l&&v(l,e,{actionType:`uncheck`,value:r}),c&&v(c,e),a.value=e,i(),s())}else t?(u&&v(u,[r],{actionType:`check`,value:r}),l&&v(l,[r],{actionType:`check`,value:r}),c&&v(c,[r]),a.value=[r],i(),s()):(u&&v(u,[],{actionType:`uncheck`,value:r}),l&&v(l,[],{actionType:`uncheck`,value:r}),c&&v(c,[]),a.value=[],i(),s())}return d(be,{checkedCountRef:s,maxRef:m(e,`max`),minRef:m(e,`min`),valueSetRef:l,disabledRef:i,mergedSizeRef:r,toggleCheckbox:u}),{mergedClsPrefix:t}},render(){return n(`div`,{class:`${this.mergedClsPrefix}-checkbox-group`,role:`group`},this.$slots)}}),Se=()=>n(`svg`,{viewBox:`0 0 64 64`,class:`check-icon`},n(`path`,{d:`M50.42,16.76L22.34,39.45l-8.1-11.46c-1.12-1.58-3.3-1.96-4.88-0.84c-1.58,1.12-1.95,3.3-0.84,4.88l10.26,14.51  c0.56,0.79,1.42,1.31,2.38,1.45c0.16,0.02,0.32,0.03,0.48,0.03c0.8,0,1.57-0.27,2.2-0.78l30.99-25.03c1.5-1.21,1.74-3.42,0.52-4.92  C54.13,15.78,51.93,15.55,50.42,16.76z`})),Ce=()=>n(`svg`,{viewBox:`0 0 100 100`,class:`line-icon`},n(`path`,{d:`M80.2,55.5H21.4c-2.8,0-5.1-2.5-5.1-5.5l0,0c0-3,2.3-5.5,5.1-5.5h58.7c2.8,0,5.1,2.5,5.1,5.5l0,0C85.2,53.1,82.9,55.5,80.2,55.5z`})),we=x([E(`checkbox`,`
 font-size: var(--n-font-size);
 outline: none;
 cursor: pointer;
 display: inline-flex;
 flex-wrap: nowrap;
 align-items: flex-start;
 word-break: break-word;
 line-height: var(--n-size);
 --n-merged-color-table: var(--n-color-table);
 `,[T(`show-label`,`line-height: var(--n-label-line-height);`),x(`&:hover`,[E(`checkbox-box`,[K(`border`,`border: var(--n-border-checked);`)])]),x(`&:focus:not(:active)`,[E(`checkbox-box`,[K(`border`,`
 border: var(--n-border-focus);
 box-shadow: var(--n-box-shadow-focus);
 `)])]),T(`inside-table`,[E(`checkbox-box`,`
 background-color: var(--n-merged-color-table);
 `)]),T(`checked`,[E(`checkbox-box`,`
 background-color: var(--n-color-checked);
 `,[E(`checkbox-icon`,[x(`.check-icon`,`
 opacity: 1;
 transform: scale(1);
 `)])])]),T(`indeterminate`,[E(`checkbox-box`,[E(`checkbox-icon`,[x(`.check-icon`,`
 opacity: 0;
 transform: scale(.5);
 `),x(`.line-icon`,`
 opacity: 1;
 transform: scale(1);
 `)])])]),T(`checked, indeterminate`,[x(`&:focus:not(:active)`,[E(`checkbox-box`,[K(`border`,`
 border: var(--n-border-checked);
 box-shadow: var(--n-box-shadow-focus);
 `)])]),E(`checkbox-box`,`
 background-color: var(--n-color-checked);
 border-left: 0;
 border-top: 0;
 `,[K(`border`,{border:`var(--n-border-checked)`})])]),T(`disabled`,{cursor:`not-allowed`},[T(`checked`,[E(`checkbox-box`,`
 background-color: var(--n-color-disabled-checked);
 `,[K(`border`,{border:`var(--n-border-disabled-checked)`}),E(`checkbox-icon`,[x(`.check-icon, .line-icon`,{fill:`var(--n-check-mark-color-disabled-checked)`})])])]),E(`checkbox-box`,`
 background-color: var(--n-color-disabled);
 `,[K(`border`,`
 border: var(--n-border-disabled);
 `),E(`checkbox-icon`,[x(`.check-icon, .line-icon`,`
 fill: var(--n-check-mark-color-disabled);
 `)])]),K(`label`,`
 color: var(--n-text-color-disabled);
 `)]),E(`checkbox-box-wrapper`,`
 position: relative;
 width: var(--n-size);
 flex-shrink: 0;
 flex-grow: 0;
 user-select: none;
 -webkit-user-select: none;
 `),E(`checkbox-box`,`
 position: absolute;
 left: 0;
 top: 50%;
 transform: translateY(-50%);
 height: var(--n-size);
 width: var(--n-size);
 display: inline-block;
 box-sizing: border-box;
 border-radius: var(--n-border-radius);
 background-color: var(--n-color);
 transition: background-color 0.3s var(--n-bezier);
 `,[K(`border`,`
 transition:
 border-color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier);
 border-radius: inherit;
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 border: var(--n-border);
 `),E(`checkbox-icon`,`
 display: flex;
 align-items: center;
 justify-content: center;
 position: absolute;
 left: 1px;
 right: 1px;
 top: 1px;
 bottom: 1px;
 `,[x(`.check-icon, .line-icon`,`
 width: 100%;
 fill: var(--n-check-mark-color);
 opacity: 0;
 transform: scale(0.5);
 transform-origin: center;
 transition:
 fill 0.3s var(--n-bezier),
 transform 0.3s var(--n-bezier),
 opacity 0.3s var(--n-bezier),
 border-color 0.3s var(--n-bezier);
 `),M({left:`1px`,top:`1px`})])]),K(`label`,`
 color: var(--n-text-color);
 transition: color .3s var(--n-bezier);
 user-select: none;
 -webkit-user-select: none;
 padding: var(--n-label-padding);
 font-weight: var(--n-label-font-weight);
 `,[x(`&:empty`,{display:`none`})])]),ee(E(`checkbox`,`
 --n-merged-color-table: var(--n-color-table-modal);
 `)),A(E(`checkbox`,`
 --n-merged-color-table: var(--n-color-table-popover);
 `))]),Te=o({name:`Checkbox`,props:Object.assign(Object.assign({},N.props),{size:String,checked:{type:[Boolean,String,Number],default:void 0},defaultChecked:{type:[Boolean,String,Number],default:!1},value:[String,Number],disabled:{type:Boolean,default:void 0},indeterminate:Boolean,label:String,focusable:{type:Boolean,default:!0},checkedValue:{type:[Boolean,String,Number],default:!0},uncheckedValue:{type:[Boolean,String,Number],default:!1},"onUpdate:checked":[Function,Array],onUpdateChecked:[Function,Array],privateInsideTable:Boolean,onChange:[Function,Array]}),setup(e){let t=r(be,null),n=c(null),{mergedClsPrefixRef:i,inlineThemeDisabled:a,mergedRtlRef:o,mergedComponentPropsRef:s}=H(e),l=c(e.defaultChecked),u=B(m(e,`checked`),l),d=V(()=>{if(t){let n=t.valueSetRef.value;return n&&e.value!==void 0?n.has(e.value):!1}else return u.value===e.checkedValue}),f=ae(e,{mergedSize(n){let{size:r}=e;if(r!==void 0)return r;if(t){let{value:e}=t.mergedSizeRef;if(e!==void 0)return e}if(n){let{mergedSize:e}=n;if(e!==void 0)return e.value}return s?.value?.Checkbox?.size||`medium`},mergedDisabled(n){let{disabled:r}=e;if(r!==void 0)return r;if(t){if(t.disabledRef.value)return!0;let{maxRef:{value:e},checkedCountRef:n}=t;if(e!==void 0&&n.value>=e&&!d.value)return!0;let{minRef:{value:r}}=t;if(r!==void 0&&n.value<=r&&d.value)return!0}return n?n.disabled.value:!1}}),{mergedDisabledRef:g,mergedSizeRef:_}=f,y=N(`Checkbox`,`-checkbox`,we,ye,e,i);function b(n){if(t&&e.value!==void 0)t.toggleCheckbox(!d.value,e.value);else{let{onChange:t,"onUpdate:checked":r,onUpdateChecked:i}=e,{nTriggerFormInput:a,nTriggerFormChange:o}=f,s=d.value?e.uncheckedValue:e.checkedValue;r&&v(r,s,n),i&&v(i,s,n),t&&v(t,s,n),a(),o(),l.value=s}}function x(e){g.value||b(e)}function S(e){if(!g.value)switch(e.key){case` `:case`Enter`:b(e)}}function C(e){switch(e.key){case` `:e.preventDefault()}}let w={focus:()=>{var e;(e=n.value)==null||e.focus()},blur:()=>{var e;(e=n.value)==null||e.blur()}},T=h(`Checkbox`,o,i),E=p(()=>{let{value:e}=_,{common:{cubicBezierEaseInOut:t},self:{borderRadius:n,color:r,colorChecked:i,colorDisabled:a,colorTableHeader:o,colorTableHeaderModal:s,colorTableHeaderPopover:c,checkMarkColor:l,checkMarkColorDisabled:u,border:d,borderFocus:f,borderDisabled:p,borderChecked:m,boxShadowFocus:h,textColor:g,textColorDisabled:v,checkMarkColorDisabledChecked:b,colorDisabledChecked:x,borderDisabledChecked:S,labelPadding:C,labelLineHeight:w,labelFontWeight:T,[P(`fontSize`,e)]:E,[P(`size`,e)]:D}}=y.value;return{"--n-label-line-height":w,"--n-label-font-weight":T,"--n-size":D,"--n-bezier":t,"--n-border-radius":n,"--n-border":d,"--n-border-checked":m,"--n-border-focus":f,"--n-border-disabled":p,"--n-border-disabled-checked":S,"--n-box-shadow-focus":h,"--n-color":r,"--n-color-checked":i,"--n-color-table":o,"--n-color-table-modal":s,"--n-color-table-popover":c,"--n-color-disabled":a,"--n-color-disabled-checked":x,"--n-text-color":g,"--n-text-color-disabled":v,"--n-check-mark-color":l,"--n-check-mark-color-disabled":u,"--n-check-mark-color-disabled-checked":b,"--n-font-size":E,"--n-label-padding":C}}),D=a?U(`checkbox`,p(()=>_.value[0]),E,e):void 0;return Object.assign(f,w,{rtlEnabled:T,selfRef:n,mergedClsPrefix:i,mergedDisabled:g,renderedChecked:d,mergedTheme:y,labelId:ie(),handleClick:x,handleKeyUp:S,handleKeyDown:C,cssVars:a?void 0:E,themeClass:D?.themeClass,onRender:D?.onRender})},render(){var e;let{$slots:t,renderedChecked:r,mergedDisabled:i,indeterminate:a,privateInsideTable:o,cssVars:s,labelId:c,label:l,mergedClsPrefix:u,focusable:d,handleKeyUp:f,handleKeyDown:p,handleClick:m}=this;(e=this.onRender)==null||e.call(this);let h=y(t.default,e=>l||e?n(`span`,{class:`${u}-checkbox__label`,id:c},l||e):null);return n(`div`,{ref:`selfRef`,class:[`${u}-checkbox`,this.themeClass,this.rtlEnabled&&`${u}-checkbox--rtl`,r&&`${u}-checkbox--checked`,i&&`${u}-checkbox--disabled`,a&&`${u}-checkbox--indeterminate`,o&&`${u}-checkbox--inside-table`,h&&`${u}-checkbox--show-label`],tabindex:i||!d?void 0:0,role:`checkbox`,"aria-checked":a?`mixed`:r,"aria-labelledby":c,style:s,onKeyup:f,onKeydown:p,onClick:m,onMousedown:()=>{W(`selectstart`,window,e=>{e.preventDefault()},{once:!0})}},n(`div`,{class:`${u}-checkbox-box-wrapper`},`\xA0`,n(`div`,{class:`${u}-checkbox-box`},n(oe,null,{default:()=>this.indeterminate?n(`div`,{key:`indeterminate`,class:`${u}-checkbox-icon`},Ce()):n(`div`,{key:`check`,class:`${u}-checkbox-icon`},Se())}),n(`div`,{class:`${u}-checkbox-box__border`}))),h)}}),Ee={padding:`4px 0`,optionIconSizeSmall:`14px`,optionIconSizeMedium:`16px`,optionIconSizeLarge:`16px`,optionIconSizeHuge:`18px`,optionSuffixWidthSmall:`14px`,optionSuffixWidthMedium:`14px`,optionSuffixWidthLarge:`16px`,optionSuffixWidthHuge:`16px`,optionIconSuffixWidthSmall:`32px`,optionIconSuffixWidthMedium:`32px`,optionIconSuffixWidthLarge:`36px`,optionIconSuffixWidthHuge:`36px`,optionPrefixWidthSmall:`14px`,optionPrefixWidthMedium:`14px`,optionPrefixWidthLarge:`16px`,optionPrefixWidthHuge:`16px`,optionIconPrefixWidthSmall:`36px`,optionIconPrefixWidthMedium:`36px`,optionIconPrefixWidthLarge:`40px`,optionIconPrefixWidthHuge:`40px`};function De(e){let{primaryColor:t,textColor2:n,dividerColor:r,hoverColor:i,popoverColor:a,invertedColor:o,borderRadius:s,fontSizeSmall:c,fontSizeMedium:l,fontSizeLarge:u,fontSizeHuge:d,heightSmall:f,heightMedium:p,heightLarge:m,heightHuge:h,textColor3:g,opacityDisabled:_}=e;return Object.assign(Object.assign({},Ee),{optionHeightSmall:f,optionHeightMedium:p,optionHeightLarge:m,optionHeightHuge:h,borderRadius:s,fontSizeSmall:c,fontSizeMedium:l,fontSizeLarge:u,fontSizeHuge:d,optionTextColor:n,optionTextColorHover:n,optionTextColorActive:t,optionTextColorChildActive:t,color:a,dividerColor:r,suffixColor:n,prefixColor:n,optionColorHover:i,optionColorActive:te(t,{alpha:.1}),groupHeaderTextColor:g,optionTextColorInverted:`#BBB`,optionTextColorHoverInverted:`#FFF`,optionTextColorActiveInverted:`#FFF`,optionTextColorChildActiveInverted:`#FFF`,colorInverted:o,dividerColorInverted:`#BBB`,suffixColorInverted:`#BBB`,prefixColorInverted:`#BBB`,optionColorHoverInverted:t,optionColorActiveInverted:t,groupHeaderTextColorInverted:`#AAA`,optionOpacityDisabled:_})}var Oe=I({name:`Dropdown`,common:D,peers:{Popover:de},self:De}),ke={padding:`8px 14px`};function Ae(e){let{borderRadius:t,boxShadow2:n,baseColor:r}=e;return Object.assign(Object.assign({},ke),{borderRadius:t,boxShadow:n,color:le(r,`rgba(0, 0, 0, .85)`),textColor:r})}var je=I({name:`Tooltip`,common:D,peers:{Popover:de},self:Ae}),Me=o({name:`Tooltip`,props:Object.assign(Object.assign({},J),N.props),slots:Object,__popover__:!0,setup(e){let{mergedClsPrefixRef:t}=H(e),n=N(`Tooltip`,`-tooltip`,void 0,je,e,t),r=c(null);return Object.assign(Object.assign({},{syncPosition(){r.value.syncPosition()},setShow(e){r.value.setShow(e)}}),{popoverRef:r,mergedTheme:n,popoverThemeOverrides:p(()=>n.value.self)})},render(){let{mergedTheme:e,internalExtraClass:t}=this;return n(q,Object.assign(Object.assign({},this.$props),{theme:e.peers.Popover,themeOverrides:e.peerOverrides.Popover,builtinThemeOverrides:this.popoverThemeOverrides,internalExtraClass:t.concat(`tooltip`),ref:`popoverRef`}),this.$slots)}}),Y=z(`n-dropdown-menu`),X=z(`n-dropdown`),Z=z(`n-dropdown-option`),Ne=o({name:`DropdownDivider`,props:{clsPrefix:{type:String,required:!0}},render(){return n(`div`,{class:`${this.clsPrefix}-dropdown-divider`})}}),Pe=o({name:`DropdownGroupHeader`,props:{clsPrefix:{type:String,required:!0},tmNode:{type:Object,required:!0}},setup(){let{showIconRef:e,hasSubmenuRef:t}=r(Y),{renderLabelRef:n,labelFieldRef:i,nodePropsRef:a,renderOptionRef:o}=r(X);return{labelField:i,showIcon:e,hasSubmenu:t,renderLabel:n,nodeProps:a,renderOption:o}},render(){let{clsPrefix:e,hasSubmenu:t,showIcon:r,nodeProps:i,renderLabel:a,renderOption:o}=this,{rawNode:s}=this.tmNode,c=n(`div`,Object.assign({class:`${e}-dropdown-option`},i?.(s)),n(`div`,{class:`${e}-dropdown-option-body ${e}-dropdown-option-body--group`},n(`div`,{"data-dropdown-option":!0,class:[`${e}-dropdown-option-body__prefix`,r&&`${e}-dropdown-option-body__prefix--show-icon`]},j(s.icon)),n(`div`,{class:`${e}-dropdown-option-body__label`,"data-dropdown-option":!0},a?a(s):j(s.title??s[this.labelField])),n(`div`,{class:[`${e}-dropdown-option-body__suffix`,t&&`${e}-dropdown-option-body__suffix--has-submenu`],"data-dropdown-option":!0})));return o?o({node:c,option:s}):c}});function Fe(e){let{textColorBase:t,opacity1:n,opacity2:r,opacity3:i,opacity4:a,opacity5:o}=e;return{color:t,opacity1Depth:n,opacity2Depth:r,opacity3Depth:i,opacity4Depth:a,opacity5Depth:o}}var Ie={name:`Icon`,common:D,self:Fe},Le=E(`icon`,`
 height: 1em;
 width: 1em;
 line-height: 1em;
 text-align: center;
 display: inline-block;
 position: relative;
 fill: currentColor;
`,[T(`color-transition`,{transition:`color .3s var(--n-bezier)`}),T(`depth`,{color:`var(--n-color)`},[x(`svg`,{opacity:`var(--n-opacity)`,transition:`opacity .3s var(--n-bezier)`})]),x(`svg`,{height:`1em`,width:`1em`})]),Re=o({_n_icon__:!0,name:`Icon`,inheritAttrs:!1,props:Object.assign(Object.assign({},N.props),{depth:[String,Number],size:[Number,String],color:String,component:[Object,Function]}),setup(e){let{mergedClsPrefixRef:t,inlineThemeDisabled:n}=H(e),r=N(`Icon`,`-icon`,Le,Ie,e,t),i=p(()=>{let{depth:t}=e,{common:{cubicBezierEaseInOut:n},self:i}=r.value;if(t!==void 0){let{color:e,[`opacity${t}Depth`]:r}=i;return{"--n-bezier":n,"--n-color":e,"--n-opacity":r}}return{"--n-bezier":n,"--n-color":``,"--n-opacity":``}}),a=n?U(`icon`,p(()=>`${e.depth||`d`}`),i,e):void 0;return{mergedClsPrefix:t,mergedStyle:p(()=>{let{size:t,color:n}=e;return{fontSize:w(t),color:n}}),cssVars:n?void 0:i,themeClass:a?.themeClass,onRender:a?.onRender}},render(){let{$parent:e,depth:r,mergedClsPrefix:i,component:a,onRender:o,themeClass:s}=this;return e?.$options?._n_icon__&&O(`icon`,"don't wrap `n-icon` inside `n-icon`"),o?.(),n(`i`,t(this.$attrs,{role:`img`,class:[`${i}-icon`,s,{[`${i}-icon--depth`]:r,[`${i}-icon--color-transition`]:r!==void 0}],style:[this.cssVars,this.mergedStyle]}),a?n(a):this.$slots)}});function Q(e,t){return e.type===`submenu`||e.type===void 0&&e[t]!==void 0}function ze(e){return e.type===`group`}function Be(e){return e.type===`divider`}function Ve(e){return e.type===`render`}var He=o({name:`DropdownOption`,props:{clsPrefix:{type:String,required:!0},tmNode:{type:Object,required:!0},parentKey:{type:[String,Number],default:null},placement:{type:String,default:`right-start`},props:Object,scrollable:Boolean},setup(e){let t=r(X),{hoverKeyRef:n,keyboardKeyRef:i,lastToggledSubmenuKeyRef:a,pendingKeyPathRef:o,activeKeyPathRef:s,animatedRef:l,mergedShowRef:u,renderLabelRef:f,renderIconRef:m,labelFieldRef:h,childrenFieldRef:_,renderOptionRef:v,nodePropsRef:y,menuPropsRef:b}=t,x=r(Z,null),C=r(Y),w=r(g),T=p(()=>e.tmNode.rawNode),E=p(()=>{let{value:t}=_;return Q(e.tmNode.rawNode,t)}),D=p(()=>{let{disabled:t}=e.tmNode;return t}),O=pe(p(()=>{if(!E.value)return!1;let{key:t,disabled:r}=e.tmNode;if(r)return!1;let{value:s}=n,{value:c}=i,{value:l}=a,{value:u}=o;return s===null?c===null?l===null?!1:u.includes(t):u.includes(t)&&u[u.length-1]!==t:u.includes(t)}),300,p(()=>i.value===null&&!l.value)),k=p(()=>!!x?.enteringSubmenuRef.value),A=c(!1);d(Z,{enteringSubmenuRef:A});function j(){A.value=!0}function M(){A.value=!1}function N(){let{parentKey:t,tmNode:r}=e;r.disabled||u.value&&(a.value=t,i.value=null,n.value=r.key)}function P(){let{tmNode:t}=e;t.disabled||u.value&&n.value!==t.key&&N()}function F(t){if(e.tmNode.disabled||!u.value)return;let{relatedTarget:r}=t;r&&!S({target:r},`dropdownOption`)&&!S({target:r},`scrollbarRail`)&&(n.value=null)}function I(){let{value:n}=E,{tmNode:r}=e;u.value&&!n&&!r.disabled&&(t.doSelect(r.key,r.rawNode),t.doUpdateShow(!1))}return{labelField:h,renderLabel:f,renderIcon:m,siblingHasIcon:C.showIconRef,siblingHasSubmenu:C.hasSubmenuRef,menuProps:b,popoverBody:w,animated:l,mergedShowSubmenu:p(()=>O.value&&!k.value),rawNode:T,hasSubmenu:E,pending:V(()=>{let{value:t}=o,{key:n}=e.tmNode;return t.includes(n)}),childActive:V(()=>{let{value:t}=s,{key:n}=e.tmNode,r=t.findIndex(e=>n===e);return r===-1?!1:r<t.length-1}),active:V(()=>{let{value:t}=s,{key:n}=e.tmNode,r=t.findIndex(e=>n===e);return r===-1?!1:r===t.length-1}),mergedDisabled:D,renderOption:v,nodeProps:y,handleClick:I,handleMouseMove:P,handleMouseEnter:N,handleMouseLeave:F,handleSubmenuBeforeEnter:j,handleSubmenuAfterEnter:M}},render(){let{animated:e,rawNode:r,mergedShowSubmenu:i,clsPrefix:a,siblingHasIcon:o,siblingHasSubmenu:s,renderLabel:c,renderIcon:u,renderOption:d,nodeProps:f,props:p,scrollable:m}=this,h=null;if(i){let e=this.menuProps?.call(this,r,r.children);h=n($,Object.assign({},e,{clsPrefix:a,scrollable:this.scrollable,tmNodes:this.tmNode.children,parentKey:this.tmNode.key}))}let g={class:[`${a}-dropdown-option-body`,this.pending&&`${a}-dropdown-option-body--pending`,this.active&&`${a}-dropdown-option-body--active`,this.childActive&&`${a}-dropdown-option-body--child-active`,this.mergedDisabled&&`${a}-dropdown-option-body--disabled`],onMousemove:this.handleMouseMove,onMouseenter:this.handleMouseEnter,onMouseleave:this.handleMouseLeave,onClick:this.handleClick},_=f?.(r),v=n(`div`,Object.assign({class:[`${a}-dropdown-option`,_?.class],"data-dropdown-option":!0},_),n(`div`,t(g,p),[n(`div`,{class:[`${a}-dropdown-option-body__prefix`,o&&`${a}-dropdown-option-body__prefix--show-icon`]},[u?u(r):j(r.icon)]),n(`div`,{"data-dropdown-option":!0,class:`${a}-dropdown-option-body__label`},c?c(r):j(r[this.labelField]??r.title)),n(`div`,{"data-dropdown-option":!0,class:[`${a}-dropdown-option-body__suffix`,s&&`${a}-dropdown-option-body__suffix--has-submenu`]},this.hasSubmenu?n(Re,null,{default:()=>n(ge,null)}):null)]),this.hasSubmenu?n(F,null,{default:()=>[n(R,null,{default:()=>n(`div`,{class:`${a}-dropdown-offset-container`},n(C,{show:this.mergedShowSubmenu,placement:this.placement,to:m&&this.popoverBody||void 0,teleportDisabled:!m},{default:()=>n(`div`,{class:`${a}-dropdown-menu-wrapper`},e?n(l,{onBeforeEnter:this.handleSubmenuBeforeEnter,onAfterEnter:this.handleSubmenuAfterEnter,name:`fade-in-scale-up-transition`,appear:!0},{default:()=>h}):h)}))})]}):null);return d?d({node:v,option:r}):v}}),Ue=o({name:`NDropdownGroup`,props:{clsPrefix:{type:String,required:!0},tmNode:{type:Object,required:!0},parentKey:{type:[String,Number],default:null}},render(){let{tmNode:e,parentKey:t,clsPrefix:r}=this,{children:i}=e;return n(s,null,n(Pe,{clsPrefix:r,tmNode:e,key:e.key}),i?.map(e=>{let{rawNode:i}=e;return i.show===!1?null:Be(i)?n(Ne,{clsPrefix:r,key:e.key}):e.isGroup?(O(`dropdown`,"`group` node is not allowed to be put in `group` node."),null):n(He,{clsPrefix:r,tmNode:e,parentKey:t,key:e.key})}))}}),We=o({name:`DropdownRenderOption`,props:{tmNode:{type:Object,required:!0}},render(){let{rawNode:{render:e,props:t}}=this.tmNode;return n(`div`,t,[e?.()])}}),$=o({name:`DropdownMenu`,props:{scrollable:Boolean,showArrow:Boolean,arrowStyle:[String,Object],clsPrefix:{type:String,required:!0},tmNodes:{type:Array,default:()=>[]},parentKey:{type:[String,Number],default:null}},setup(e){let{renderIconRef:t,childrenFieldRef:n}=r(X);d(Y,{showIconRef:p(()=>{let n=t.value;return e.tmNodes.some(e=>{if(e.isGroup)return e.children?.some(({rawNode:e})=>n?n(e):e.icon);let{rawNode:t}=e;return n?n(t):t.icon})}),hasSubmenuRef:p(()=>{let{value:t}=n;return e.tmNodes.some(e=>{if(e.isGroup)return e.children?.some(({rawNode:e})=>Q(e,t));let{rawNode:n}=e;return Q(n,t)})})});let i=c(null);return d(re,null),d(se,null),d(g,i),{bodyRef:i}},render(){let{parentKey:e,clsPrefix:t,scrollable:r}=this,i=this.tmNodes.map(i=>{let{rawNode:a}=i;return a.show===!1?null:Ve(a)?n(We,{tmNode:i,key:i.key}):Be(a)?n(Ne,{clsPrefix:t,key:i.key}):ze(a)?n(Ue,{clsPrefix:t,tmNode:i,parentKey:e,key:i.key}):n(He,{clsPrefix:t,tmNode:i,parentKey:e,key:i.key,props:a.props,scrollable:r})});return n(`div`,{class:[`${t}-dropdown-menu`,r&&`${t}-dropdown-menu--scrollable`],ref:`bodyRef`},r?n(k,{contentClass:`${t}-dropdown-menu__content`},{default:()=>i}):i,this.showArrow?ne({clsPrefix:t,arrowStyle:this.arrowStyle,arrowClass:void 0,arrowWrapperClass:void 0,arrowWrapperStyle:void 0}):null)}}),Ge=E(`dropdown-menu`,`
 transform-origin: var(--v-transform-origin);
 background-color: var(--n-color);
 border-radius: var(--n-border-radius);
 box-shadow: var(--n-box-shadow);
 position: relative;
 transition:
 background-color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier);
`,[ue(),E(`dropdown-option`,`
 position: relative;
 `,[x(`a`,`
 text-decoration: none;
 color: inherit;
 outline: none;
 `,[x(`&::before`,`
 content: "";
 position: absolute;
 left: 0;
 right: 0;
 top: 0;
 bottom: 0;
 `)]),E(`dropdown-option-body`,`
 display: flex;
 cursor: pointer;
 position: relative;
 height: var(--n-option-height);
 line-height: var(--n-option-height);
 font-size: var(--n-font-size);
 color: var(--n-option-text-color);
 transition: color .3s var(--n-bezier);
 `,[x(`&::before`,`
 content: "";
 position: absolute;
 top: 0;
 bottom: 0;
 left: 4px;
 right: 4px;
 transition: background-color .3s var(--n-bezier);
 border-radius: var(--n-border-radius);
 `),L(`disabled`,[T(`pending`,`
 color: var(--n-option-text-color-hover);
 `,[K(`prefix, suffix`,`
 color: var(--n-option-text-color-hover);
 `),x(`&::before`,`background-color: var(--n-option-color-hover);`)]),T(`active`,`
 color: var(--n-option-text-color-active);
 `,[K(`prefix, suffix`,`
 color: var(--n-option-text-color-active);
 `),x(`&::before`,`background-color: var(--n-option-color-active);`)]),T(`child-active`,`
 color: var(--n-option-text-color-child-active);
 `,[K(`prefix, suffix`,`
 color: var(--n-option-text-color-child-active);
 `)])]),T(`disabled`,`
 cursor: not-allowed;
 opacity: var(--n-option-opacity-disabled);
 `),T(`group`,`
 font-size: calc(var(--n-font-size) - 1px);
 color: var(--n-group-header-text-color);
 `,[K(`prefix`,`
 width: calc(var(--n-option-prefix-width) / 2);
 `,[T(`show-icon`,`
 width: calc(var(--n-option-icon-prefix-width) / 2);
 `)])]),K(`prefix`,`
 width: var(--n-option-prefix-width);
 display: flex;
 justify-content: center;
 align-items: center;
 color: var(--n-prefix-color);
 transition: color .3s var(--n-bezier);
 z-index: 1;
 `,[T(`show-icon`,`
 width: var(--n-option-icon-prefix-width);
 `),E(`icon`,`
 font-size: var(--n-option-icon-size);
 `)]),K(`label`,`
 white-space: nowrap;
 flex: 1;
 z-index: 1;
 `),K(`suffix`,`
 box-sizing: border-box;
 flex-grow: 0;
 flex-shrink: 0;
 display: flex;
 justify-content: flex-end;
 align-items: center;
 min-width: var(--n-option-suffix-width);
 padding: 0 8px;
 transition: color .3s var(--n-bezier);
 color: var(--n-suffix-color);
 z-index: 1;
 `,[T(`has-submenu`,`
 width: var(--n-option-icon-suffix-width);
 `),E(`icon`,`
 font-size: var(--n-option-icon-size);
 `)]),E(`dropdown-menu`,`pointer-events: all;`)]),E(`dropdown-offset-container`,`
 pointer-events: none;
 position: absolute;
 left: 0;
 right: 0;
 top: -4px;
 bottom: -4px;
 `)]),E(`dropdown-divider`,`
 transition: background-color .3s var(--n-bezier);
 background-color: var(--n-divider-color);
 height: 1px;
 margin: 4px 0;
 `),E(`dropdown-menu-wrapper`,`
 transform-origin: var(--v-transform-origin);
 width: fit-content;
 `),x(`>`,[E(`scrollbar`,`
 height: inherit;
 max-height: inherit;
 `)]),L(`scrollable`,`
 padding: var(--n-padding);
 `),T(`scrollable`,[K(`content`,`
 padding: var(--n-padding);
 `)])]),Ke={animated:{type:Boolean,default:!0},keyboard:{type:Boolean,default:!0},size:String,inverted:Boolean,placement:{type:String,default:`bottom`},onSelect:[Function,Array],options:{type:Array,default:()=>[]},menuProps:Function,showArrow:Boolean,renderLabel:Function,renderIcon:Function,renderOption:Function,nodeProps:Function,labelField:{type:String,default:`label`},keyField:{type:String,default:`key`},childrenField:{type:String,default:`children`},value:[String,Number]},qe=Object.keys(J),Je=o({name:`Dropdown`,inheritAttrs:!1,props:Object.assign(Object.assign(Object.assign({},J),Ke),N.props),setup(e){let t=c(!1),n=B(m(e,`show`),t),r=p(()=>{let{keyField:t,childrenField:n}=e;return _(e.options,{getKey(e){return e[t]},getDisabled(e){return e.disabled===!0},getIgnored(e){return e.type===`divider`||e.type===`render`},getChildren(e){return e[n]}})}),i=p(()=>r.value.treeNodes),a=c(null),o=c(null),s=c(null),l=p(()=>a.value??o.value??s.value??null),u=p(()=>r.value.getPath(l.value).keyPath),h=p(()=>r.value.getPath(e.value).keyPath),g=V(()=>e.keyboard&&n.value);fe({keydown:{ArrowUp:{prevent:!0,handler:A},ArrowRight:{prevent:!0,handler:k},ArrowDown:{prevent:!0,handler:j},ArrowLeft:{prevent:!0,handler:O},Enter:{prevent:!0,handler:M},Escape:D}},g);let{mergedClsPrefixRef:y,inlineThemeDisabled:b,mergedComponentPropsRef:x}=H(e),S=p(()=>e.size||x?.value?.Dropdown?.size||`medium`),C=N(`Dropdown`,`-dropdown`,Ge,Oe,e,y);d(X,{labelFieldRef:m(e,`labelField`),childrenFieldRef:m(e,`childrenField`),renderLabelRef:m(e,`renderLabel`),renderIconRef:m(e,`renderIcon`),hoverKeyRef:a,keyboardKeyRef:o,lastToggledSubmenuKeyRef:s,pendingKeyPathRef:u,activeKeyPathRef:h,animatedRef:m(e,`animated`),mergedShowRef:n,nodePropsRef:m(e,`nodeProps`),renderOptionRef:m(e,`renderOption`),menuPropsRef:m(e,`menuProps`),doSelect:w,doUpdateShow:T}),f(n,t=>{!e.animated&&!t&&E()});function w(t,n){let{onSelect:r}=e;r&&v(r,t,n)}function T(n){let{"onUpdate:show":r,onUpdateShow:i}=e;r&&v(r,n),i&&v(i,n),t.value=n}function E(){a.value=null,o.value=null,s.value=null}function D(){T(!1)}function O(){I(`left`)}function k(){I(`right`)}function A(){I(`up`)}function j(){I(`down`)}function M(){let e=F();e?.isLeaf&&n.value&&(w(e.key,e.rawNode),T(!1))}function F(){let{value:e}=r,{value:t}=l;return!e||t===null?null:e.getNode(t)??null}function I(e){let{value:t}=l,{value:{getFirstAvailableNode:n}}=r,i=null;if(t===null){let e=n();e!==null&&(i=e.key)}else{let t=F();if(t){let n;switch(e){case`down`:n=t.getNext();break;case`up`:n=t.getPrev();break;case`right`:n=t.getChild();break;case`left`:n=t.getParent();break}n&&(i=n.key)}}i!==null&&(a.value=null,o.value=i)}let L=p(()=>{let{inverted:t}=e,n=S.value,{common:{cubicBezierEaseInOut:r},self:i}=C.value,{padding:a,dividerColor:o,borderRadius:s,optionOpacityDisabled:c,[P(`optionIconSuffixWidth`,n)]:l,[P(`optionSuffixWidth`,n)]:u,[P(`optionIconPrefixWidth`,n)]:d,[P(`optionPrefixWidth`,n)]:f,[P(`fontSize`,n)]:p,[P(`optionHeight`,n)]:m,[P(`optionIconSize`,n)]:h}=i,g={"--n-bezier":r,"--n-font-size":p,"--n-padding":a,"--n-border-radius":s,"--n-option-height":m,"--n-option-prefix-width":f,"--n-option-icon-prefix-width":d,"--n-option-suffix-width":u,"--n-option-icon-suffix-width":l,"--n-option-icon-size":h,"--n-divider-color":o,"--n-option-opacity-disabled":c};return t?(g[`--n-color`]=i.colorInverted,g[`--n-option-color-hover`]=i.optionColorHoverInverted,g[`--n-option-color-active`]=i.optionColorActiveInverted,g[`--n-option-text-color`]=i.optionTextColorInverted,g[`--n-option-text-color-hover`]=i.optionTextColorHoverInverted,g[`--n-option-text-color-active`]=i.optionTextColorActiveInverted,g[`--n-option-text-color-child-active`]=i.optionTextColorChildActiveInverted,g[`--n-prefix-color`]=i.prefixColorInverted,g[`--n-suffix-color`]=i.suffixColorInverted,g[`--n-group-header-text-color`]=i.groupHeaderTextColorInverted):(g[`--n-color`]=i.color,g[`--n-option-color-hover`]=i.optionColorHover,g[`--n-option-color-active`]=i.optionColorActive,g[`--n-option-text-color`]=i.optionTextColor,g[`--n-option-text-color-hover`]=i.optionTextColorHover,g[`--n-option-text-color-active`]=i.optionTextColorActive,g[`--n-option-text-color-child-active`]=i.optionTextColorChildActive,g[`--n-prefix-color`]=i.prefixColor,g[`--n-suffix-color`]=i.suffixColor,g[`--n-group-header-text-color`]=i.groupHeaderTextColor),g}),R=b?U(`dropdown`,p(()=>`${S.value[0]}${e.inverted?`i`:``}`),L,e):void 0;return{mergedClsPrefix:y,mergedTheme:C,mergedSize:S,tmNodes:i,mergedShow:n,handleAfterLeave:()=>{e.animated&&E()},doUpdateShow:T,cssVars:b?void 0:L,themeClass:R?.themeClass,onRender:R?.onRender}},render(){let e=(e,r,i,a,o)=>{var s;let{mergedClsPrefix:c,menuProps:l}=this;(s=this.onRender)==null||s.call(this);let u=l?.(void 0,this.tmNodes.map(e=>e.rawNode))||{},d={ref:me(r),class:[e,`${c}-dropdown`,`${c}-dropdown--${this.mergedSize}-size`,this.themeClass],clsPrefix:c,tmNodes:this.tmNodes,style:[...i,this.cssVars],showArrow:this.showArrow,arrowStyle:this.arrowStyle,scrollable:this.scrollable,onMouseenter:a,onMouseleave:o};return n($,t(this.$attrs,d,u))},{mergedTheme:r}=this,i={show:this.mergedShow,theme:r.peers.Popover,themeOverrides:r.peerOverrides.Popover,internalOnAfterLeave:this.handleAfterLeave,internalRenderBody:e,onUpdateShow:this.doUpdateShow,"onUpdate:show":void 0};return n(q,Object.assign({},b(this.$props,qe),i),{trigger:()=>{var e;return(e=this.$slots).default?.call(e)}})}});export{ke as a,Te as c,ve as d,ge as f,je as i,xe as l,me as m,Fe as n,Oe as o,he as p,Me as r,De as s,Je as t,ye as u};