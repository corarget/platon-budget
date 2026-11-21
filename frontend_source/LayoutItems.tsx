import {Fragment,type ReactNode} from 'react';
import {visibleItems,type Group,type ItemId} from './personalization';

export function LayoutItems<G extends Group>({group,items}:{
 group:G;
 items:Partial<Record<ItemId<G>,ReactNode>>;
}) {
 return visibleItems(group).map(id=><Fragment key={id}>{items[id as ItemId<G>]}</Fragment>);
}
