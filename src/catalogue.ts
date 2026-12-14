import type {Catalogue,Group,Unit,Product} from './engine';
const row=(id:string,name:string,group:Group,pack:number,unit:Unit,price:number,image?:string):Product=>({id,name,group,pack,unit,price,availability:'in_stock',image});
export const sample:Catalogue={id:'sample',name:'Solo Basket sample store',source:'sample',products:[
row('r1','Everyday long grain rice','rice',1,'kg',3800,'/products/rice.svg'),
row('r5','Family rice pack','rice',5,'kg',17500,'/products/rice.svg'),
row('f1','Maize flour','flour',1,'kg',2300),
row('f2','Maize flour family pack','flour',2,'kg',4200),
row('b1','Red kidney beans','beans',500,'g',2200),
row('b2','Red kidney beans','beans',1,'kg',4100),
row('e6','Farm eggs','eggs',6,'each',4200,'/products/eggs.svg'),
row('e15','Egg tray','eggs',15,'each',9900,'/products/eggs.svg'),
row('m1','Fresh whole milk','milk',1,'l',3500,'/approved-assets/product-milk.webp'),
row('t1','Fresh tomatoes','tomatoes',1,'kg',2500,'/approved-assets/product-tomatoes.webp'),
row('t2','Tomatoes small pack','tomatoes',500,'g',1400,'/products/tomatoes.svg'),
row('o1','Red onions','onions',500,'g',1500),
row('g1','Leafy greens','greens',250,'g',1000,'/products/spinach.svg'),
row('fr1','Fresh bananas','fruit',1,'kg',2000,'/approved-assets/product-bananas.webp'),
row('oil1','Cooking oil','oil',1,'l',6500),
row('oil2','Cooking oil','oil',500,'ml',3500),
row('br1','White bread','bread',400,'g',1800,'/approved-assets/product-bread.webp'),
row('s1','Laundry soap','soap',800,'g',3200)
]};
