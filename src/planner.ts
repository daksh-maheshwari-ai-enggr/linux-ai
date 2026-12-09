import { Annotation, StateGraph, START, END } from '@langchain/langgraph';

// Pass the model call in as a dependency so the workflow can be tested offline.
export function planner(generate: (request: string) => Promise<unknown>) {
  const State = Annotation.Root({ request: Annotation<string>(), command: Annotation<string>() });
  return new StateGraph(State)
    .addNode('draft', async ({ request }) => {
      const reply = await generate(request);
      if (typeof reply !== 'string') throw new Error('Expected a text draft.');
      const command = reply.trim();
      // A Readline reply must fit one editable line and contain no terminal controls.
      if (!command || /[\x00-\x1f\x7f-\x9f]/u.test(command) || command.includes('```')) {
        throw new Error('Provider returned an invalid single-line draft.');
      }
      return { command };
    })
    .addEdge(START, 'draft')
    .addEdge('draft', END)
    .compile();
}
