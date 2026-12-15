import { getCollection } from 'astro:content';

const live = ({ data }: { data: { draft: boolean } }) => !data.draft;

export const getPosts = async () =>
  (await getCollection('blog', live)).sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());

export const getNotes = async () =>
  (await getCollection('notes', live)).sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());

export const getProjects = async () =>
  (await getCollection('projects', live)).sort((a, b) => a.data.order - b.data.order || b.data.year - a.data.year);
