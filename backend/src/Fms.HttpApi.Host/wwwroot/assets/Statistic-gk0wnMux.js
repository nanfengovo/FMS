import{M as e,k as t,y as n}from"./vue.runtime.esm-bundler-BULczL5Q.js";import{$ as r,Ct as i,Kn as a,X as o,gt as s,ht as c,qn as l}from"./Select-B5kRESws.js";import{r as u}from"./index-Cvl7O__k.js";var d=a(`statistic`,[l(`label`,`
 font-weight: var(--n-label-font-weight);
 transition: .3s color var(--n-bezier);
 font-size: var(--n-label-font-size);
 color: var(--n-label-text-color);
 `),a(`statistic-value`,`
 margin-top: 4px;
 font-weight: var(--n-value-font-weight);
 `,[l(`prefix`,`
 margin: 0 4px 0 0;
 font-size: var(--n-value-font-size);
 transition: .3s color var(--n-bezier);
 color: var(--n-value-prefix-text-color);
 `,[a(`icon`,{verticalAlign:`-0.125em`})]),l(`content`,`
 font-size: var(--n-value-font-size);
 transition: .3s color var(--n-bezier);
 color: var(--n-value-text-color);
 `),l(`suffix`,`
 margin: 0 0 0 4px;
 font-size: var(--n-value-font-size);
 transition: .3s color var(--n-bezier);
 color: var(--n-value-suffix-text-color);
 `,[a(`icon`,{verticalAlign:`-0.125em`})])])]),f=t({name:`Statistic`,props:Object.assign(Object.assign({},o.props),{tabularNums:Boolean,label:String,value:[String,Number]}),slots:Object,setup(e){let{mergedClsPrefixRef:t,inlineThemeDisabled:i,mergedRtlRef:a}=s(e),l=o(`Statistic`,`-statistic`,d,u,e,t),f=r(`Statistic`,a,t),p=n(()=>{let{self:{labelFontWeight:e,valueFontSize:t,valueFontWeight:n,valuePrefixTextColor:r,labelTextColor:i,valueSuffixTextColor:a,valueTextColor:o,labelFontSize:s},common:{cubicBezierEaseInOut:c}}=l.value;return{"--n-bezier":c,"--n-label-font-size":s,"--n-label-font-weight":e,"--n-label-text-color":i,"--n-value-font-weight":n,"--n-value-font-size":t,"--n-value-prefix-text-color":r,"--n-value-suffix-text-color":a,"--n-value-text-color":o}}),m=i?c(`statistic`,void 0,p,e):void 0;return{rtlEnabled:f,mergedClsPrefix:t,cssVars:i?void 0:p,themeClass:m?.themeClass,onRender:m?.onRender}},render(){var t;let{mergedClsPrefix:n,$slots:{default:r,label:a,prefix:o,suffix:s}}=this;return(t=this.onRender)==null||t.call(this),e(`div`,{class:[`${n}-statistic`,this.themeClass,this.rtlEnabled&&`${n}-statistic--rtl`],style:this.cssVars},i(a,t=>e(`div`,{class:`${n}-statistic__label`},this.label||t)),e(`div`,{class:`${n}-statistic-value`,style:{fontVariantNumeric:this.tabularNums?`tabular-nums`:``}},i(o,t=>t&&e(`span`,{class:`${n}-statistic-value__prefix`},t)),this.value===void 0?i(r,t=>t&&e(`span`,{class:`${n}-statistic-value__content`},t)):e(`span`,{class:`${n}-statistic-value__content`},this.value),i(s,t=>t&&e(`span`,{class:`${n}-statistic-value__suffix`},t))))}});export{f as t};