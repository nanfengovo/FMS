import{M as e,k as t,q as n}from"./vue.runtime.esm-bundler-BULczL5Q.js";import{$ as r,Gn as i,Jn as a,Kn as o,Yn as s,Z as c,c as l,gt as u,qn as d}from"./Select-B5kRESws.js";var f=`0!important`,p=`-1px!important`;function m(e){return a(`${e}-type`,[i(`& +`,[o(`button`,{},[a(`${e}-type`,[d(`border`,{borderLeftWidth:f}),d(`state-border`,{left:p})])])])])}function h(e){return a(`${e}-type`,[i(`& +`,[o(`button`,[a(`${e}-type`,[d(`border`,{borderTopWidth:f}),d(`state-border`,{top:p})])])])])}var g=o(`button-group`,`
 flex-wrap: nowrap;
 display: inline-flex;
 position: relative;
`,[s(`vertical`,{flexDirection:`row`},[s(`rtl`,[o(`button`,[i(`&:first-child:not(:last-child)`,`
 margin-right: ${f};
 border-top-right-radius: ${f};
 border-bottom-right-radius: ${f};
 `),i(`&:last-child:not(:first-child)`,`
 margin-left: ${f};
 border-top-left-radius: ${f};
 border-bottom-left-radius: ${f};
 `),i(`&:not(:first-child):not(:last-child)`,`
 margin-left: ${f};
 margin-right: ${f};
 border-radius: ${f};
 `),m(`default`),a(`ghost`,[m(`primary`),m(`info`),m(`success`),m(`warning`),m(`error`)])])])]),a(`vertical`,{flexDirection:`column`},[o(`button`,[i(`&:first-child:not(:last-child)`,`
 margin-bottom: ${f};
 margin-left: ${f};
 margin-right: ${f};
 border-bottom-left-radius: ${f};
 border-bottom-right-radius: ${f};
 `),i(`&:last-child:not(:first-child)`,`
 margin-top: ${f};
 margin-left: ${f};
 margin-right: ${f};
 border-top-left-radius: ${f};
 border-top-right-radius: ${f};
 `),i(`&:not(:first-child):not(:last-child)`,`
 margin: ${f};
 border-radius: ${f};
 `),h(`default`),a(`ghost`,[h(`primary`),h(`info`),h(`success`),h(`warning`),h(`error`)])])])]),_=t({name:`ButtonGroup`,props:{size:String,vertical:Boolean},setup(e){let{mergedClsPrefixRef:t,mergedRtlRef:i}=u(e);return c(`-button-group`,g,t),n(l,e),{rtlEnabled:r(`ButtonGroup`,i,t),mergedClsPrefix:t}},render(){let{mergedClsPrefix:t}=this;return e(`div`,{class:[`${t}-button-group`,this.rtlEnabled&&`${t}-button-group--rtl`,this.vertical&&`${t}-button-group--vertical`],role:`group`},this.$slots)}});export{_ as t};