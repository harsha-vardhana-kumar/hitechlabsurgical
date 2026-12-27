import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./qa/connected',testMatch:'*.spec.ts',workers:1,retries:0,timeout:90000,
  expect:{timeout:10000},reporter:[['list'],['html',{open:'never',outputFolder:'test-results/connected-report'}]],
  outputDir:'test-results/connected',
  use:{browserName:'chromium',baseURL:'http://localhost:3317',viewport:{width:1440,height:1000},actionTimeout:12000,trace:'retain-on-failure',screenshot:'only-on-failure',launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}},
  webServer:[
    ...(['admin','website','billing'] as const).map((name,i)=>({command:`npm run start --workspace @hitech/${name}`,url:`http://localhost:${3217+i}/robots.txt`,env:{PORT:String(3217+i),HITECH_WORKSPACE_STAGE:'production',HITECH_CONTENT_API_URL:'http://localhost:3317/api/public'},timeout:60000})),
    {command:'node --import tsx qa/connected/server.ts',url:'http://localhost:3317/__qa/ready',timeout:30000},
  ],
});
