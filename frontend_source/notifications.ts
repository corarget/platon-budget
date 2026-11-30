export type NoticeType = "success" | "error" | "info";
export function notify(message:string,type:NoticeType="info",onAction?:()=>void){
 window.dispatchEvent(new CustomEvent("platon:notify",{detail:{message,type,onAction,actionLabel:onAction?"Повторить":undefined}}));
}
