import {serveFeed} from '../scripts/site-feeds.mjs';
export const onRequest = context => serveFeed(context);
