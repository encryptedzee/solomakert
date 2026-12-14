import {test,expect} from '@playwright/test';
import {Buffer} from 'node:buffer';

async function open(page){
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');
 await expect(page.getByRole('heading',{name:/Good food\. Better shopping\./})).toBeVisible();
 return errors;
}
async function noOverflow(page){
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
}
test('guest journey, real budget guard, shopping checklist and repeat list',async({page,isMobile},testInfo)=>{
 const errors=await open(page);
 await noOverflow(page);
 await page.screenshot({path:testInfo.outputPath('01-plan.png'),fullPage:true});
 await page.getByRole('button',{name:/My own shopping list/}).click();
 await page.getByLabel('How much do you want to spend?').fill('5000');
 await page.getByRole('button',{name:'Start my list'}).click();
 await expect(page.getByRole('heading',{name:'Make it your basket.'})).toBeVisible();
 await page.getByRole('textbox',{name:'Search products'}).fill('Everyday long grain rice');
 await page.getByRole('button',{name:'Add Everyday long grain rice',exact:true}).click();
 await expect(page.locator('.sb-summary h2')).toHaveText('TZS 3,800');
 await expect(page.getByRole('button',{name:'Add one Everyday long grain rice'})).toBeDisabled();
 await noOverflow(page);
 await page.screenshot({path:testInfo.outputPath('02-basket.png'),fullPage:true});
 await page.getByRole('button',{name:'Save for next time'}).click();
 await expect(page.getByRole('status')).toHaveText(/saved on this device/);
 await (isMobile?page.getByRole('button',{name:'Use list',exact:true}):page.getByRole('button',{name:'Use shopping list',exact:true})).click();
 await expect(page.getByRole('heading',{name:'Your shopping list'})).toBeVisible();
 await page.getByRole('checkbox',{name:'Mark Everyday long grain rice collected'}).check();
 await expect(page.getByText('1 of 1 items checked')).toBeVisible();
 const dl=page.waitForEvent('download');
 await page.getByRole('button',{name:'Download list'}).click();
 expect((await dl).suggestedFilename()).toBe('solo-basket-list.txt');
 await noOverflow(page);
 await page.screenshot({path:testInfo.outputPath('03-shopping.png'),fullPage:true});
 await page.reload();
 await page.getByRole('button',{name:'Repeat previous shopping'}).click();
 await expect(page.locator('.sb-summary h2')).toHaveText('TZS 3,800');
 expect(errors).toEqual([]);
});
test('retailer CSV preview keeps missing items and unavailable stock transparent',async({page},testInfo)=>{
 const errors=await open(page);
 await page.getByRole('button',{name:'For retailers',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Retailer studio'})).toBeVisible();
 await page.getByRole('button',{name:'Import catalogue'}).click();
 const dialog=page.getByRole('dialog',{name:'Retailer catalogue preview'});
 await expect(dialog).toBeVisible();
 await dialog.getByLabel('Catalogue display name').fill('Authorized test catalogue');
 await dialog.getByLabel('Upload product CSV').setInputFiles({name:'pilot.csv',mimeType:'text/csv',buffer:Buffer.from('sku,name,category,pack_quantity,pack_unit,price_tzs,availability\nA,Test rice,rice,1,kg,4000,in_stock\nB,Test beans,beans,1,kg,2000,out_of_stock\n')});
 await dialog.getByRole('button',{name:'Preview catalogue'}).click();
 await expect(dialog).not.toBeVisible();
 await expect(page.getByText('Authorized test catalogue',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Preview shopper'}).click();
 await page.getByRole('button',{name:/Cook something good/}).click();
 await page.getByLabel('How much do you want to spend?').fill('10000');
 await page.getByRole('button',{name:'Build my basket'}).click();
 await expect(page.getByText('Some needs are not fully covered.')).toBeVisible();
 await expect(page.getByText('Test rice',{exact:true}).first()).toBeVisible();
 await expect(page.getByRole('button',{name:'Add Test beans',exact:true})).toHaveCount(0);
 await expect(page.locator('.sb-summary h2')).toHaveText('TZS 4,000');
 await noOverflow(page);
 await page.screenshot({path:testInfo.outputPath('04-catalogue-preview.png'),fullPage:true});
 expect(errors).toEqual([]);
});

test('landing and retailer studio are responsive and catalogue filters are functional',async({page},testInfo)=>{
 const errors=await open(page);
 await noOverflow(page);
 await page.screenshot({path:testInfo.outputPath('01-landing.png'),fullPage:true});
 await page.getByRole('button',{name:'For retailers',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Retailer studio'})).toBeVisible();
 await expect(page.getByRole('table')).toBeVisible();
 await page.getByRole('textbox',{name:'Search catalogue'}).fill('Everyday long grain rice');
 await expect(page.getByRole('row').filter({hasText:'Everyday long grain rice'})).toHaveCount(1);
 await page.getByLabel('Stock filter').selectOption('out_of_stock');
 await expect(page.getByText('No matching products')).toBeVisible();
 await page.getByRole('textbox',{name:'Search catalogue'}).fill('');
 await page.getByLabel('Stock filter').selectOption('all');
 await page.getByRole('button',{name:'Next page'}).click();
 await expect(page.getByText('11–18 of 18 products')).toBeVisible();
 await noOverflow(page);
 await page.screenshot({path:testInfo.outputPath('02-retailer.png'),fullPage:true});
 expect(errors).toEqual([]);
});

test('quick plan prefills budget, household and duration; motion can be paused',async({page},testInfo)=>{
 const errors=await open(page);
 await page.getByRole('button',{name:'Pause visual motion'}).click();
 await expect(page.getByRole('button',{name:'Play visual motion'})).toBeVisible();
 await page.getByRole('button',{name:'Show from your kitchen'}).click();
 await expect(page.getByRole('button',{name:'Show from your kitchen'})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('textbox',{name:'Describe your shopping plan'}).fill('TZS 50,000 for 4 people for 7 days');
 await page.getByRole('button',{name:'Start',exact:true}).click();
 await expect(page.getByLabel('How much do you want to spend?')).toHaveValue('50000');
 await expect(page.locator('.plan-recap')).toContainText('7 days');
 await expect(page.locator('.plan-recap')).toContainText('50,000');
 await noOverflow(page);
 await page.screenshot({path:testInfo.outputPath('quick-plan.png'),fullPage:true});
 expect(errors).toEqual([]);
});
test('reduced-motion preference disables autoplay controls',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await open(page);
 await expect(page.getByRole('button',{name:'Pause visual motion'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Play visual motion'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Show from your kitchen'})).toHaveAttribute('aria-pressed','true');
});

test('living basket changes with budget and transfers the exact estimate into the shopping workspace',async({page},testInfo)=>{
 const errors=await open(page);
 const budget=page.getByRole('spinbutton',{name:'Live basket budget'});
 await budget.fill('1000');
 const low=await page.getByTestId('living-total').innerText();
 expect(Number(low.replace(/[^0-9]/g,''))).toBeLessThanOrEqual(1000);
 await budget.fill('50000');
 const amount=await page.getByTestId('living-total').innerText();
 expect(amount).not.toBe(low);
 await page.getByRole('button',{name:'Increase preview people'}).click();
 await expect(page.locator('.living-counter b')).toHaveText('5');
 const exact=await page.getByTestId('living-total').innerText();
 await page.screenshot({path:testInfo.outputPath('living-basket.png'),fullPage:true});
 await page.getByRole('button',{name:'Review this basket'}).click();
 await expect(page.locator('.sb-summary h2')).toHaveText(exact);
 await noOverflow(page);
 expect(errors).toEqual([]);
});
