import {useLayoutEffect,useRef,type ReactNode} from 'react';

export default function TrackerDialog({id,className,labelledBy,onClose,children}: {
 id: string;
 className: string;
 labelledBy: string;
 onClose: () => void;
 children: ReactNode;
}) {
 const dialog = useRef<HTMLDialogElement>(null);
 const outside = useRef(false);
 useLayoutEffect(() => {
  const node = dialog.current!;
  const trigger = document.activeElement;
  node.showModal();
  return () => {
   node.close();
   if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({preventScroll:true});
  };
 }, []);

 return <dialog ref={dialog} id={id} className={'tracker-dialog ' + className} aria-labelledby={labelledBy}
  onCancel={event=>{event.preventDefault();onClose()}}
  onPointerDown={event=>{outside.current=event.target===event.currentTarget}}
  onClick={event=>{
   if(outside.current&&event.target===event.currentTarget)onClose();
   outside.current=false;
  }}>
  <div className="tracker-dialog-body">{children}</div>
 </dialog>;
}
