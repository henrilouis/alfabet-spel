interface Comment {
  type: string;
}

interface Context {
  sourceCode: { getAllComments: () => Comment[] };
  report: (problem: { node: Comment; message: string }) => void;
}

const noComments = {
  create: (context: Context) => ({
    Program() {
      for (const node of context.sourceCode.getAllComments()) {
        context.report({ node, message: 'No comments: make the code say it, or fix what the comment excuses.' });
      }
    },
  }),
};

export default { meta: { name: 'alfabet' }, rules: { 'no-comments': noComments } };
