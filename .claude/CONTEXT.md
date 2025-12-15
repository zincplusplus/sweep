# Inbox Reset Web

## What We're Building
A simple Gmail cleanup tool for people with full inboxes who don't want to pay for more Gmail storage.

## Why We're Building It
Gmail asks for money when your inbox is full. This tool helps you free up space by easily removing emails you no longer need.

## How It Works
1. **Import** - Load emails from Gmail
2. **Select** - Use smart filters to find useless emails (newsletters, promotions, old emails, etc.)
3. **Delete** - Bulk delete selected emails

## Key Features
- **Smart filters** - Find common patterns of useless emails
- **Protected emails** - Mark important emails to never delete by accident
- **Bulk operations** - Delete thousands of emails at once
- **Privacy-first** - Everything happens in your browser, no server storage

## Tech Stack

## Framework & Libraries
- **Alpine.js** (CDN) - Reactive frontend framework
- **Vanilla HTML/CSS/JS** - Core web technologies
- **Gmail API** - Email access and management
- **IndexedDB** - Client-side database storage

## Styling
- **Plain CSS** - No frameworks
- **DM Sans** font (Google Fonts)
- **Media queries** for light/dark themes and mobile/desktop

## Development
- **Python HTTP server** - Development server (port 5173)
- **No build process** - Static files only

## Architecture
- **Client-side only** - No backend server
- **OAuth2** - Gmail authentication
- **Progressive** - Works without JavaScript for basic content

## Key Files
- `index.html` - Public homepage
- `login.html` - Authentication page
- `dashboard.html` - Protected dashboard
- `js/auth.js` - Gmail OAuth handling
- `js/emaildb.js` - IndexedDB wrapper
- `css/styles.css` - Minimal styling

## Commands
- `npm run dev` - Start development server on port 5173