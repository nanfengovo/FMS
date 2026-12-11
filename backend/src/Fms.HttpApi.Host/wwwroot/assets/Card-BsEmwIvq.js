import{M as e,k as t,y as n}from"./vue.runtime.esm-bundler-BULczL5Q.js";import{$ as r,At as i,Ct as a,Gn as o,H as s,Jn as c,Kn as l,L as u,N as d,Qn as f,Wn as p,X as m,Xn as h,Zn as g,gt as _,ht as v,qn as y,yt as b,zn as x}from"./Select-B5kRESws.js";function S(e){return Object.keys(e)}var C={paddingSmall:`12px 16px 12px`,paddingMedium:`19px 24px 20px`,paddingLarge:`23px 32px 24px`,paddingHuge:`27px 40px 28px`,titleFontSizeSmall:`16px`,titleFontSizeMedium:`18px`,titleFontSizeLarge:`18px`,titleFontSizeHuge:`18px`,closeIconSize:`18px`,closeSize:`22px`};function w(e){let{primaryColor:t,borderRadius:n,lineHeight:r,fontSize:i,cardColor:a,textColor2:o,textColor1:s,dividerColor:c,fontWeightStrong:l,closeIconColor:u,closeIconColorHover:d,closeIconColorPressed:f,closeColorHover:p,closeColorPressed:m,modalColor:h,boxShadow1:g,popoverColor:_,actionColor:v}=e;return Object.assign(Object.assign({},C),{lineHeight:r,color:a,colorModal:h,colorPopover:_,colorTarget:t,colorEmbedded:v,colorEmbeddedModal:v,colorEmbeddedPopover:v,textColor:o,titleTextColor:s,borderColor:c,actionColor:v,titleFontWeight:l,closeColorHover:p,closeColorPressed:m,closeBorderRadius:n,closeIconColor:u,closeIconColorHover:d,closeIconColorPressed:f,fontSizeSmall:i,fontSizeMedium:i,fontSizeLarge:i,fontSizeHuge:i,boxShadow:g,borderRadius:n})}var T={name:`Card`,common:u,self:w},E=l(`card-content`,`
 flex: 1;
 min-width: 0;
 box-sizing: border-box;
 padding: 0 var(--n-padding-left) var(--n-padding-bottom) var(--n-padding-left);
 font-size: var(--n-font-size);
`),D=o([l(`card`,`
 font-size: var(--n-font-size);
 line-height: var(--n-line-height);
 display: flex;
 flex-direction: column;
 width: 100%;
 box-sizing: border-box;
 position: relative;
 border-radius: var(--n-border-radius);
 background-color: var(--n-color);
 color: var(--n-text-color);
 word-break: break-word;
 transition: 
 color .3s var(--n-bezier),
 background-color .3s var(--n-bezier),
 box-shadow .3s var(--n-bezier),
 border-color .3s var(--n-bezier);
 `,[p({background:`var(--n-color-modal)`}),c(`hoverable`,[o(`&:hover`,`box-shadow: var(--n-box-shadow);`)]),c(`content-segmented`,[o(`>`,[l(`card-content`,`
 padding-top: var(--n-padding-bottom);
 `),y(`content-scrollbar`,[o(`>`,[l(`scrollbar-container`,[o(`>`,[l(`card-content`,`
 padding-top: var(--n-padding-bottom);
 `)])])])])])]),c(`content-soft-segmented`,[o(`>`,[l(`card-content`,`
 margin: 0 var(--n-padding-left);
 padding: var(--n-padding-bottom) 0;
 `),y(`content-scrollbar`,[o(`>`,[l(`scrollbar-container`,[o(`>`,[l(`card-content`,`
 margin: 0 var(--n-padding-left);
 padding: var(--n-padding-bottom) 0;
 `)])])])])])]),c(`footer-segmented`,[o(`>`,[y(`footer`,`
 padding-top: var(--n-padding-bottom);
 `)])]),c(`footer-soft-segmented`,[o(`>`,[y(`footer`,`
 padding: var(--n-padding-bottom) 0;
 margin: 0 var(--n-padding-left);
 `)])]),o(`>`,[l(`card-header`,`
 box-sizing: border-box;
 display: flex;
 align-items: center;
 font-size: var(--n-title-font-size);
 padding:
 var(--n-padding-top)
 var(--n-padding-left)
 var(--n-padding-bottom)
 var(--n-padding-left);
 `,[y(`main`,`
 font-weight: var(--n-title-font-weight);
 transition: color .3s var(--n-bezier);
 flex: 1;
 min-width: 0;
 color: var(--n-title-text-color);
 `),y(`extra`,`
 display: flex;
 align-items: center;
 font-size: var(--n-font-size);
 font-weight: 400;
 transition: color .3s var(--n-bezier);
 color: var(--n-text-color);
 `),y(`close`,`
 margin: 0 0 0 8px;
 transition:
 background-color .3s var(--n-bezier),
 color .3s var(--n-bezier);
 `)]),y(`action`,`
 box-sizing: border-box;
 transition:
 background-color .3s var(--n-bezier),
 border-color .3s var(--n-bezier);
 background-clip: padding-box;
 background-color: var(--n-action-color);
 `),E,l(`card-content`,[o(`&:first-child`,`
 padding-top: var(--n-padding-bottom);
 `)]),y(`content-scrollbar`,`
 display: flex;
 flex-direction: column;
 `,[o(`>`,[l(`scrollbar-container`,[o(`>`,[E])])]),o(`&:first-child >`,[l(`scrollbar-container`,[o(`>`,[l(`card-content`,`
 padding-top: var(--n-padding-bottom);
 `)])])])]),y(`footer`,`
 box-sizing: border-box;
 padding: 0 var(--n-padding-left) var(--n-padding-bottom) var(--n-padding-left);
 font-size: var(--n-font-size);
 `,[o(`&:first-child`,`
 padding-top: var(--n-padding-bottom);
 `)]),y(`action`,`
 background-color: var(--n-action-color);
 padding: var(--n-padding-bottom) var(--n-padding-left);
 border-bottom-left-radius: var(--n-border-radius);
 border-bottom-right-radius: var(--n-border-radius);
 `)]),l(`card-cover`,`
 overflow: hidden;
 width: 100%;
 border-radius: var(--n-border-radius) var(--n-border-radius) 0 0;
 `,[o(`img`,`
 display: block;
 width: 100%;
 `)]),c(`bordered`,`
 border: 1px solid var(--n-border-color);
 `,[o(`&:target`,`border-color: var(--n-color-target);`)]),c(`action-segmented`,[o(`>`,[y(`action`,[o(`&:not(:first-child)`,`
 border-top: 1px solid var(--n-border-color);
 `)])])]),c(`content-segmented, content-soft-segmented`,[o(`>`,[l(`card-content`,`
 transition: border-color 0.3s var(--n-bezier);
 `,[o(`&:not(:first-child)`,`
 border-top: 1px solid var(--n-border-color);
 `)]),y(`content-scrollbar`,`
 transition: border-color 0.3s var(--n-bezier);
 `,[o(`&:not(:first-child)`,`
 border-top: 1px solid var(--n-border-color);
 `)])])]),c(`footer-segmented, footer-soft-segmented`,[o(`>`,[y(`footer`,`
 transition: border-color 0.3s var(--n-bezier);
 `,[o(`&:not(:first-child)`,`
 border-top: 1px solid var(--n-border-color);
 `)])])]),c(`embedded`,`
 background-color: var(--n-color-embedded);
 `)]),g(l(`card`,`
 background: var(--n-color-modal);
 `,[c(`embedded`,`
 background-color: var(--n-color-embedded-modal);
 `)])),f(l(`card`,`
 background: var(--n-color-popover);
 `,[c(`embedded`,`
 background-color: var(--n-color-embedded-popover);
 `)]))]),O={title:[String,Function],contentClass:String,contentStyle:[Object,String],contentScrollable:Boolean,headerClass:String,headerStyle:[Object,String],headerExtraClass:String,headerExtraStyle:[Object,String],footerClass:String,footerStyle:[Object,String],embedded:Boolean,segmented:{type:[Boolean,Object],default:!1},size:String,bordered:{type:Boolean,default:!0},closable:Boolean,hoverable:Boolean,role:String,onClose:[Function,Array],tag:{type:String,default:`div`},cover:Function,content:[String,Function],footer:Function,action:Function,headerExtra:Function,closeFocusable:Boolean},k=S(O),A=t({name:`Card`,props:Object.assign(Object.assign({},m.props),O),slots:Object,setup(e){let t=()=>{let{onClose:t}=e;t&&i(t)},{inlineThemeDisabled:a,mergedClsPrefixRef:o,mergedRtlRef:s,mergedComponentPropsRef:c}=_(e),l=m(`Card`,`-card`,D,T,e,o),u=r(`Card`,s,o),d=n(()=>e.size||c?.value?.Card?.size||`medium`),f=n(()=>{let e=d.value,{self:{color:t,colorModal:n,colorTarget:r,textColor:i,titleTextColor:a,titleFontWeight:o,borderColor:s,actionColor:c,borderRadius:u,lineHeight:f,closeIconColor:p,closeIconColorHover:m,closeIconColorPressed:g,closeColorHover:_,closeColorPressed:v,closeBorderRadius:y,closeIconSize:b,closeSize:S,boxShadow:C,colorPopover:w,colorEmbedded:T,colorEmbeddedModal:E,colorEmbeddedPopover:D,[h(`padding`,e)]:O,[h(`fontSize`,e)]:k,[h(`titleFontSize`,e)]:A},common:{cubicBezierEaseInOut:j}}=l.value,{top:M,left:N,bottom:P}=x(O);return{"--n-bezier":j,"--n-border-radius":u,"--n-color":t,"--n-color-modal":n,"--n-color-popover":w,"--n-color-embedded":T,"--n-color-embedded-modal":E,"--n-color-embedded-popover":D,"--n-color-target":r,"--n-text-color":i,"--n-line-height":f,"--n-action-color":c,"--n-title-text-color":a,"--n-title-font-weight":o,"--n-close-icon-color":p,"--n-close-icon-color-hover":m,"--n-close-icon-color-pressed":g,"--n-close-color-hover":_,"--n-close-color-pressed":v,"--n-border-color":s,"--n-box-shadow":C,"--n-padding-top":M,"--n-padding-bottom":P,"--n-padding-left":N,"--n-font-size":k,"--n-title-font-size":A,"--n-close-size":S,"--n-close-icon-size":b,"--n-close-border-radius":y}}),p=a?v(`card`,n(()=>d.value[0]),f,e):void 0;return{rtlEnabled:u,mergedClsPrefix:o,mergedTheme:l,handleCloseClick:t,cssVars:a?void 0:f,themeClass:p?.themeClass,onRender:p?.onRender}},render(){let{segmented:t,bordered:n,hoverable:r,mergedClsPrefix:i,rtlEnabled:o,onRender:c,embedded:l,tag:u,$slots:f}=this;return c?.(),e(u,{class:[`${i}-card`,this.themeClass,l&&`${i}-card--embedded`,{[`${i}-card--rtl`]:o,[`${i}-card--content-scrollable`]:this.contentScrollable,[`${i}-card--content${typeof t!=`boolean`&&t.content===`soft`?`-soft`:``}-segmented`]:t===!0||t!==!1&&t.content,[`${i}-card--footer${typeof t!=`boolean`&&t.footer===`soft`?`-soft`:``}-segmented`]:t===!0||t!==!1&&t.footer,[`${i}-card--action-segmented`]:t===!0||t!==!1&&t.action,[`${i}-card--bordered`]:n,[`${i}-card--hoverable`]:r}],style:this.cssVars,role:this.role},a(f.cover,t=>{let n=this.cover?b([this.cover()]):t;return n&&e(`div`,{class:`${i}-card-cover`,role:`none`},n)}),a(f.header,t=>{let{title:n}=this,r=n?b(typeof n==`function`?[n()]:[n]):t;return r||this.closable?e(`div`,{class:[`${i}-card-header`,this.headerClass],style:this.headerStyle,role:`heading`},e(`div`,{class:`${i}-card-header__main`,role:`heading`},r),a(f[`header-extra`],t=>{let n=this.headerExtra?b([this.headerExtra()]):t;return n&&e(`div`,{class:[`${i}-card-header__extra`,this.headerExtraClass],style:this.headerExtraStyle},n)}),this.closable&&e(s,{clsPrefix:i,class:`${i}-card-header__close`,onClick:this.handleCloseClick,focusable:this.closeFocusable,absolute:!0})):null}),a(f.default,t=>{let{content:n}=this,r=n?b(typeof n==`function`?[n()]:[n]):t;return r?this.contentScrollable?e(d,{class:`${i}-card__content-scrollbar`,contentClass:[`${i}-card-content`,this.contentClass],contentStyle:this.contentStyle},r):e(`div`,{class:[`${i}-card-content`,this.contentClass],style:this.contentStyle,role:`none`},r):null}),a(f.footer,t=>{let n=this.footer?b([this.footer()]):t;return n&&e(`div`,{class:[`${i}-card__footer`,this.footerClass],style:this.footerStyle,role:`none`},n)}),a(f.action,t=>{let n=this.action?b([this.action()]):t;return n&&e(`div`,{class:`${i}-card__action`,role:`none`},n)}))}});export{w as a,T as i,k as n,S as o,O as r,A as t};