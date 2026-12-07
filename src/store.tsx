import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { seedProducts, categories as seedCategories, type Product, type Category } from '../shared/catalog';
export const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
export const frontendOnlyDemo = import.meta.env.PROD;
export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  if (frontendOnlyDemo) throw new Error('This action is unavailable in the frontend demonstration.');
  const res = await fetch(`/api${path}`, { credentials: 'include', ...options, headers: { ...(options.body && !(options.body instanceof FormData) ? {'Content-Type':'application/json'} : {}), ...options.headers } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || 'Something went wrong. Please try again.');
  return data;
}
export type User = { id: string; name: string; email: string; role: string; addresses?: any[]; wishlist?: string[] };
export type CartItem = { productId: string; color: string; quantity: number };
function saved<T>(key: string, fallback: T): T { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; } }
type Store = {
  products: Product[]; categories: Category[]; settings: Record<string, any>; user: User|null; setUser: (u: User|null)=>void;
  demo: boolean; online: boolean; reload: ()=>Promise<void>; cart: CartItem[]; cartOpen: boolean; setCartOpen: (v:boolean)=>void;
  addCart: (p:Product,color?:string,quantity?:number)=>void; updateCart:(id:string,color:string,quantity:number)=>void; clearCart:()=>void;
  wishlist:string[]; toggleWish:(id:string)=>void; notify:(s:string)=>void; count:number; subtotal:number;
};
const Ctx = createContext<Store>(null!);
export const useStore = () => useContext(Ctx);
export function StoreProvider({children}:{children:ReactNode}) {
  const [products,setProducts] = useState(seedProducts), [categories,setCategories]=useState(seedCategories);
  const [settings,setSettings]=useState<Record<string,any>>({}), [user,setUser]=useState<User|null>(null), [demo,setDemo]=useState(true),[online,setOnline]=useState(false);
  const [cart,setCart]=useState<CartItem[]>(()=>saved('maxam-cart',[])), [wishlist,setWishlist]=useState<string[]>(()=>saved('maxam-wishlist',[]));
  const [cartOpen,setCartOpen]=useState(false), [toast,setToast]=useState('');
  const notify=(s:string)=>setToast(s);
  async function reload(){if(frontendOnlyDemo){setProducts(seedProducts);setCategories(seedCategories);setSettings({});setDemo(true);setOnline(false);return;}try { const d=await api('/catalog');setProducts(d.products);setCategories(d.categories);setSettings(d.settings||{});setDemo(d.demo);setOnline(true); } catch {setOnline(false);}}
  useEffect(()=>{if(frontendOnlyDemo)return;void reload();api('/auth/me').then(d=>{setUser(d.user);if(d.user?.wishlist)setWishlist(d.user.wishlist)}).catch(()=>{});},[]);
  useEffect(()=>{localStorage.setItem('maxam-cart',JSON.stringify(cart))},[cart]);
  useEffect(()=>{localStorage.setItem('maxam-wishlist',JSON.stringify(wishlist))},[wishlist]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),4200);return()=>clearTimeout(t)},[toast]);
  function addCart(p:Product,color=p.colors[0]?.name||'Default',quantity=1){
    const existing=cart.find(i=>i.productId===p.id&&i.color===color);const total=cart.filter(i=>i.productId===p.id).reduce((s,i)=>s+i.quantity,0);
    if(total+quantity>p.stock){notify('This quantity is not available.');return;}
    setCart(c=>existing?c.map(i=>i===existing?{...i,quantity:i.quantity+quantity}:i):[...c,{productId:p.id,color,quantity}]);setCartOpen(true);
  }
  function updateCart(id:string,color:string,quantity:number){const p=products.find(p=>p.id===id);const other=cart.filter(i=>i.productId===id&&i.color!==color).reduce((s,i)=>s+i.quantity,0);if(quantity>0&&(!p||quantity+other>p.stock)){notify('This quantity is not available.');return;}setCart(c=>c.map(i=>i.productId===id&&i.color===color?{...i,quantity}:i).filter(i=>i.quantity>0));}
  function toggleWish(id:string){const next=wishlist.includes(id)?wishlist.filter(x=>x!==id):[...wishlist,id];setWishlist(next);if(user)api('/account/wishlist',{method:'PUT',body:JSON.stringify({productIds:next})}).catch(e=>notify(e.message));}
  const subtotal=cart.reduce((s,i)=>s+(products.find(p=>p.id===i.productId)?.price||0)*i.quantity,0), count=cart.reduce((s,i)=>s+i.quantity,0);
  return <Ctx.Provider value={{products,categories,settings,user,setUser,demo,online,reload,cart,cartOpen,setCartOpen,addCart,updateCart,clearCart:()=>setCart([]),wishlist,toggleWish,notify,count,subtotal}}>{children}{toast&&<div className="toast" role="status">{toast}<button onClick={()=>setToast('')} aria-label="Dismiss notification">×</button></div>}</Ctx.Provider>
}

