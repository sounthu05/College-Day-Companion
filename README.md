# College Day Companion

A personal college organizer built to help students manage their everyday college activities in one place.

## Features

- **Google Authentication** – Sign in using your Google account.
- **Subjects & Tasks** – Organize subjects and track academic tasks.
- **Things to Carry** – Keep track of items needed for college.
- **Timetable** – Manage your college schedule.
- **Budget Management** – Set and manage your budget.
- **Expense Tracking** – Record and review daily expenses.
- **Reminders** – Create reminders for important activities.
- **Push Notifications** – Receive reminder notifications.
- **Cloud Sync** – Store and sync your personal data using Firebase.
- **Theme Support** – Switch between available themes.

## Tech Stack

- React
- Vite
- JavaScript
- Firebase Authentication
- Cloud Firestore
- Firebase Cloud Functions
- Firebase Cloud Messaging
- ESLint

## Setup

### 1. Clone the repository

```bash
git clone <repository-url>
cd college-day-companion
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root and configure the required Firebase environment variables using `.env.example`.

### 4. Start the development server

```bash
npm run dev
```

## Build

To create a production build:

```bash
npm run build
```

## Lint

To check the code using ESLint:

```bash
npm run lint
```

## Firebase

This project uses Firebase for authentication, data storage and reminder-related notification functionality.

Firebase configuration is required before running the project.

## Project Status

Developed as a personal student productivity project.

