import {expect, test} from "@playwright/test";


test("Login page test",async({page}) =>{
await page.goto("https://opensource-demo.orangehrmlive.com/web/index.php/auth/login", {waitUntil : "domcontentloaded"});
await page.getByRole('textbox', { name: 'Username' }).pressSequentially("Admin", { delay: 400 })
await page.getByRole('textbox', {name : 'Password'}).pressSequentially("admin123", { delay: 400 })
await page.getByRole('button', {name: 'Login'}).click()
await expect(page).toHaveTitle("OrangeHRM")
console.log(await page.title())
// await page.waitForTimeout(5000)
})