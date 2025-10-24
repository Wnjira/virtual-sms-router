Virtual SMS Router - Sandbox version

Instructions:
1. Deploy to Render:
   - Create a new Web Service on Render and connect your GitHub repo.
   - Build command: npm install
   - Start command: npm start

2. Add environment variables on Render:
   - AT_USERNAME = sandbox
   - AT_API_KEY = atsk_de3f20c5d353c1604663e02a5bc632982a8b912e6210496656001ea4cd892bfbea1d8ddb
   - (Optional) AT_WEBHOOK_TOKEN = any-secret-token

3. Set Africa's Talking sandbox Incoming Messages callback URL:
   https://virtual-sms-router.onrender.com/api/webhook/africastalking
   (Replace domain with your Render service URL.)

4. Use the dashboard at /sms-router to generate virtual numbers, link real numbers and view inbox.

Files included:
- server.js
- package.json
- public/index.html
- public/app.js
- public/styles.css
- messages.json (initially empty)
- numbers.json (initially empty)