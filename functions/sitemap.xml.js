import entries from './admin/catalog.json';
import {serveFeed} from '../scripts/site-feeds.mjs';
export const onRequest = context => serveFeed(context,entries);
