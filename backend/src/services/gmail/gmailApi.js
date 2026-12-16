import { google } from 'googleapis';
export const gmailClient = (auth) => google.gmail({ version: 'v1', auth });
