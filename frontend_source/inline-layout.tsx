import {createContext,useContext,type ReactNode} from 'react';

const InlineLayoutContext=createContext(false);

export function InlineLayoutProvider({editing,children}:{editing:boolean;children:ReactNode}){
 return <InlineLayoutContext.Provider value={editing}>{children}</InlineLayoutContext.Provider>;
}

export function useInlineLayout(){
 return useContext(InlineLayoutContext);
}
