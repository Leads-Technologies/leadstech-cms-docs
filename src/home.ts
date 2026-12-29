import topics from '../data/home.json';

export function homeTopics(groups:{name:string;docs:string[]}[]) {
  const sections=groups.map(group=>{
    const topic=topics.find(t=>group.docs.includes(t.start));
    if (!topic || topic.links.some(link=>!group.docs.includes(link.doc))) {
      throw new Error('Missing home topic or shortcut in '+group.name);
    }
    return {...topic, name:group.name};
  });
  if (new Set(sections.map(s=>s.start)).size!==topics.length || sections.length!==topics.length) {
    throw new Error('Check home topic coverage');
  }
  return sections;
}
