// The front door: ant-scribble.pages.dev hands every visit to the Worker in /server, which does all the work.
export default { fetch: (request, env) => env.HOME.fetch(request) }
