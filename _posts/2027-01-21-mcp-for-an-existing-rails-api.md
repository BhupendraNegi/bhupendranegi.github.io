---
layout: post
title: MCP for Rails APIs
subtitle: Follow one library catalogue lookup through an HTTP endpoint and a tool built with the official MCP Ruby SDK.
date: 2027-01-21 10:00:00 +0530
tags: [Rails, Ruby, AI]
animated_cover: true
cover: /assets/images/blog/mcp-rails-api.jpg
---

A library already has a Rails endpoint that tells its website how many copies of a book are on the shelf. Now someone wants an assistant to answer “Is *Eloquent Ruby* available downtown?” The database knows the answer. Rails already knows how to look it up. What, exactly, would adding the Model Context Protocol buy you?

##### What is MCP, and who talks to whom?

An **API**, or application programming interface, is a contract for calling an application. The library’s existing HTTP API might promise that a particular URL returns a count of available copies. The **Model Context Protocol (MCP)** defines a shared way for AI applications to discover capabilities offered by other software and request them. One such capability is a **tool**: a named operation with a description and a schema for its inputs. [MCP architecture specification](https://modelcontextprotocol.org/specification/2026-07-28/architecture){:target="_blank" rel="noopener"}

The **host** is the assistant application the reader uses. It contains an MCP **client** that exchanges messages with an MCP **server**. Here the Rails app provides that server. The **Ruby SDK** is the gem that implements the protocol in Ruby, so the Rails developer can concentrate on what the lookup should do. [Official Ruby SDK and examples](https://github.com/modelcontextprotocol/ruby-sdk){:target="_blank" rel="noopener"}

<figure class="post-figure">
  <div class="post-figure-flow">
    <div class="post-figure-step">
      {% include icon.html name="message-square" class="site-icon" %}
      <span class="post-figure-step-label">Assistant and client</span>
      <span class="post-figure-step-sub">The reader asks about the downtown branch.</span>
    </div>
    <span class="post-figure-arrow" aria-hidden="true">{% include icon.html name="arrow-right" class="site-icon" %}</span>
    <div class="post-figure-step">
      {% include icon.html name="code-2" class="site-icon" %}
      <span class="post-figure-step-label">Rails MCP server</span>
      <span class="post-figure-step-sub">Receives a tool call with the edition and branch.</span>
    </div>
    <span class="post-figure-arrow" aria-hidden="true">{% include icon.html name="arrow-right" class="site-icon" %}</span>
    <div class="post-figure-step">
      {% include icon.html name="database" class="site-icon" %}
      <span class="post-figure-step-label">Catalogue query</span>
      <span class="post-figure-step-sub">Counts the copies available to borrow.</span>
    </div>
  </div>
  <figcaption class="post-figure-caption">The count travels back along the same path. The assistant can turn it into a sentence; Rails remains responsible for the number.</figcaption>
</figure>

To see what that extra protocol buys us, start at the other entrance to the same catalogue: the HTTP endpoint that already serves the library website.

##### Start with the lookup you already trust

Imagine the web client has resolved the title to an ISBN. It calls the existing endpoint:

```http
GET /api/availability?isbn=9780321584106&branch=downtown HTTP/1.1
Host: catalogue.example
```

The response is small enough to show in full:

```json
{"isbn":"9780321584106","branch":"downtown","available_copies":2}
```

The web client can make this request because a developer taught it the route, parameter names, and meaning of the response. You could teach one assistant the same things with a provider-specific tool definition and a small HTTP wrapper. That’s a reasonable place to stop if you own both applications.

##### What changes when a second assistant comes along?

MCP gives compatible clients a common way to discover and invoke tools. A client can ask your server for its tools with `tools/list`. For this example, it receives a tool called `check_availability`, a description of what it does, and an input schema requiring an ISBN and a branch code. It can then send `tools/call` with those arguments. The client doesn’t need to know your Rails route. It does still need the server address, any required credentials, and a way to obtain the ISBN. [Official MCP Ruby SDK](https://github.com/modelcontextprotocol/ruby-sdk){:target="_blank" rel="noopener"}

That last detail matters. If the reader gives only a title and the catalogue has three editions, an assistant needs a title lookup or a follow-up question. A beautifully described availability tool still can’t pick the right edition from information it never received.

##### Keep one definition of “available”

Suppose `Catalogue.availability(isbn:, branch:)` is the query your Rails controller already uses. It accounts for reservations and excludes copies that are being repaired. In this example it returns a hash for public catalogue entries, including an available count of zero, and returns `nil` for an unknown ISBN or branch. Both the web API and the MCP tool should use that query. Otherwise the assistant might promise someone a book the website says is on hold.

Here’s the adapter using the official `mcp` gem:

```ruby
class CheckAvailability < MCP::Tool
  tool_name "check_availability"
  description "Look up available copies of one ISBN at one library branch."
  input_schema(
    properties: {
      isbn: { type: "string", description: "ISBN of the selected edition" },
      branch: { type: "string", description: "Branch code, e.g. downtown" }
    },
    required: %w[isbn branch]
  )

  def self.call(isbn:, branch:, server_context:)
    availability = Catalogue.availability(isbn: isbn, branch: branch)
    payload = availability || { error: "Unknown ISBN or branch" }
    MCP::Tool::Response.new(
      [{ type: "text", text: JSON.generate(payload) }],
      error: availability.nil?
    )
  end
end

server = MCP::Server.new(name: "library_catalogue", tools: [CheckAvailability])
```

The snippet assumes Rails has loaded the SDK, JSON, and the shared catalogue query. Registering the tool defines what the server offers. To expose it from Rails, mount the SDK’s Streamable HTTP transport and connect a compatible client to that endpoint. The SDK repository includes a small Rails app showing the route and transport wiring. [Official Rails example](https://github.com/modelcontextprotocol/ruby-sdk/tree/main/examples/rails){:target="_blank" rel="noopener"}

##### What tool-use studies tell us to check

The Berkeley Function Calling Leaderboard evaluates several different abilities, including choosing a relevant function, supplying arguments, and handling conversations with missing parameters. That separation matters here. An assistant can choose `check_availability` correctly and still supply the wrong branch. Looking only at whether Rails returned a successful response would count that as a win. [Berkeley Function Calling Leaderboard and methodology](https://gorilla.cs.berkeley.edu/leaderboard.html){:target="_blank" rel="noopener"}

*MCP-Bench* studies tasks that require models to coordinate tools across real MCP servers. One useful idea from its design is to inspect the whole sequence of calls. For our library, the reader supplied a **title**, while the tool requires an **ISBN**. A model that guesses an ISBN can produce a very convincing answer about the wrong edition. The benchmark evaluates tool use; whether MCP earns its keep in a particular Rails app still depends on who needs to connect. [MCP-Bench paper](https://arxiv.org/abs/2508.20453){:target="_blank" rel="noopener"} · [Evaluation tasks and runner](https://github.com/Accenture/mcp-bench){:target="_blank" rel="noopener"}

I’d try three conversations before inviting another client to use the tool:

1. **Known ISBN and branch.** Inspect the call and confirm both arguments match what the reader supplied.
2. **Title with several editions.** Give the assistant a title lookup tool or let it ask for the edition. Check where the eventual ISBN came from.
3. **Missing branch.** Ask “Is there a copy?” with no branch in the conversation. A follow-up question is a better outcome than an invented branch code.

Those checks test the assistant’s choices. The table below tests the other half of the contract: what Rails returns once the arguments are known.

##### Try the cases where an answer could mislead someone

| Catalogue state | What the tool should return | What the reader should hear |
| --- | --- | --- |
| Two available copies downtown | A successful lookup with a count of two | “Downtown currently has two copies.” |
| A known edition with every copy on loan | A successful lookup with a count of zero | “Downtown has this edition, but none are available.” |
| Unknown branch code | A lookup error | A request to check the branch. Reporting zero would imply the lookup succeeded. |

I’d test the catalogue rules once at the query layer. Then give the HTTP endpoint and the MCP adapter the same three fixtures and check that both preserve the distinction between zero and unknown. If your existing endpoint is scoped to a signed-in reader, the tool must pass the same authenticated scope into the query. The public branch inventory here deliberately keeps that example small.

##### Would I add it?

If the only consumer is your own chat interface and it needs one stable endpoint, a direct integration is easy to explain and maintain. MCP earns its place when several compatible clients need to discover and call the same capabilities. You maintain one tool contract, while Rails keeps answering the question it already understood: is there a copy on the shelf?
