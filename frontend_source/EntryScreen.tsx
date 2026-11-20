import type {ReactNode} from 'react';
import type {LucideIcon} from 'lucide-react';

export function EntryComposer({id, title, icon:Icon, children}:{
 id:string;
 title:string;
 icon:LucideIcon;
 children:ReactNode;
}) {
 return <section className="entry-composer" id={id} aria-labelledby={id+'-title'}>
  <header className="entry-composer-title">
   <span className="entry-composer-icon"><Icon size={19} aria-hidden="true"/></span>
   <h2 id={id+'-title'}>{title}</h2>
  </header>
  <div className="entry-composer-body">{children}</div>
 </section>;
}

export default function EntryScreen({type, composer, queue, journal, summary}:{
 type:'hours'|'money';
 composer:ReactNode;
 queue:ReactNode;
 journal:ReactNode;
 summary:ReactNode;
}) {
 return <div className="entry-screen" data-workspace={type}>
  <div className="section-records">
   {composer}
   {queue}
   {journal}
  </div>
  {summary}
 </div>;
}
