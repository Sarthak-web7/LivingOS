# Google Calendar sync

LivingOS can keep your tasks and your main Google Calendar in step. Google ties this to one copy of the extension, identified by its ID, so you need a client ID of your own. It's free, and you do it once.

You need a copy you [built yourself](../../README.md#or-build-it-yourself), already loaded in Chrome.

## 1. Copy your extension's ID

Open `chrome://extensions` and copy the **ID** on the LivingOS card. It depends on where the folder is, so don't move it afterwards.

## 2. Make a client ID

In the [Google Cloud console](https://console.cloud.google.com):

1. Create a project, with any name.
2. Search for **Google Calendar API** and enable it.
3. Open **Google Auth Platform** and fill in the app name and your email. For the audience, choose **External**.
4. Under **Audience**, add your own Google account as a **test user**.
5. Under **Clients**, choose **Create client**, then the type **Chrome Extension**. Paste the ID from step 1 as the **Item ID**.
6. Copy the client ID it gives you. It ends in `.apps.googleusercontent.com`.

Google moves these pages around now and then. Its own guide is [here](https://developer.chrome.com/docs/extensions/how-to/integrate/oauth).

## 3. Build with it

In the `LivingOS` folder (the one with `package.json`), copy `.env.example` to `.env.local` and fill in the line:

```
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

Then run `npm run build` and press reload on the LivingOS card.

## 4. Connect

In LivingOS, open **Settings**, find **Google Calendar** and click **Connect**. Google warns that it hasn't verified the app: that app is the one you just made.

## If something goes wrong

- **Settings says "Not set up".** The build has no client ID. Check that `.env.local` is beside `package.json`, then build and reload again.
- **"bad client id".** The Item ID in Google's console isn't your extension's current ID. This happens when the folder has moved.
- **It asks you to sign in again every week.** Google ends access after 7 days while an app's status is Testing. Choosing **Publish app** under **Audience** stops that.
