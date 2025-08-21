# VOXO Translator PWA

Welcome to the VOXO Translator PWA! This is a complete, production-ready translator and voice application built as a Progressive Web App. It's fast, works offline, and is installable on mobile devices.

## Features

*   **Voice Input**: Speech-to-text for hands-free input.
*   **Manual Text Input**: Standard text area for typing.
*   **Multi-Language Translation**: Fast and accurate translation powered by LibreTranslate.
*   **Text-to-Speech Output**: Listen to the translated text.
*   **Translation History**: Automatically saves your translations locally for future reference.
*   **Copy & Share**: Easily copy translations to your clipboard or share them with other apps.
*   **PWA Enabled**: Installable on your home screen with offline support for the app shell.
*   **Ad Placeholders**: Clearly marked placeholders for Banner, Interstitial, and Native ads.
*   **Settings Panel**: Includes a dark/light theme switcher and a link to the privacy policy.
*   **Rewarded Feature**: A simulated rewarded ad flow to unlock "premium" features.

## How to Run the App

Since this is a web application, you cannot run it by simply opening the `index.html` file in your browser, as some features (like service workers) require a secure context (HTTPS). The easiest way to run it locally is with a simple web server.

1.  **Navigate to the `voxo-app` directory** in your terminal.
2.  **If you have Python 3**, run the following command:
    ```bash
    python -m http.server
    ```
3.  **If you have Node.js**, you can install a simple server package:
    ```bash
    npm install -g serve
    serve .
    ```
4.  Open your web browser and navigate to `http://localhost:8000` (or the address provided by your server).

## Ad Integration Instructions

**A Note on AdSense vs. AdMob:** This project is a Progressive Web App (PWA), which is a web-based application. The correct ad platform for web applications is **Google AdSense**. The AdMob IDs you provided are for native Android/iOS apps and will not work in a PWA. The instructions below guide you on integrating AdSense. If you build a native app in the future (for example, by wrapping this PWA), you would then use the native AdMob SDK.

The application has placeholders for you to integrate your Google AdSense ad units.

1.  **Banner Ad**: In `index.html`, find the `div` with the class `ad-placeholder-banner`. Replace the content of this div with your AdSense banner ad code.
2.  **Interstitial Ad**: In `index.html`, find the `div` with the ID `interstitial-ad`. The JavaScript will automatically show this container after every 5 translations. You should place your AdSense interstitial display logic within this container.
3.  **Native Ad**: In `index.html`, find the `li` element with the class `ad-placeholder-native`. Replace the content of this list item with your AdSense native ad code to have it appear within the history list.

**Note on Rewarded Ads**: The logic for rewarded ads is simulated in `script.js`. You will need to replace the `setTimeout` simulation with your AdSense rewarded ad code, ensuring the `premiumVoicesUnlocked` flag in `localStorage` is set to `'true'` in your reward callback.

## PWA Icons

For the app to be fully installable with proper icons, you must create and place your own icons in the `assets/` directory. The required files are:

*   `assets/icon-192x192.png`
*   `assets/icon-512x512.png`

These icons are referenced in the `manifest.json` file. Ensure they are PNGs of the correct size.

---

### A Note on the Privacy Policy

The included `privacy.html` file has been populated with a generic policy. You **must** update the "Last updated" date and the contact email address (`support@example.com`) to reflect your own details before publishing the application.
