---
layout: post
title: RubyLLM 2.0 vs. a Provider SDK
subtitle: Build the same release-note generator twice and see where the choice of gem starts to matter.
date: 2026-12-20 09:00:00 +0530
tags: [Ruby, Rails, AI]
animated_cover: true
cover: /assets/images/blog/rubyllm-vs-provider-sdk.jpg
---

A teammate wants a button that turns a changelog into release notes. There’s one input, one answer, and a person who reviews it before publication. Should the Gemfile say `openai` or `ruby_llm`? Counting the lines in a hello-world example won’t tell you much. A better question is what you’ll have to change when the second feature request arrives.

##### What are you actually choosing?

A **large language model (LLM)** generates a response from the input you send it. A **provider**, such as OpenAI, runs the model and exposes an application programming interface (API). Rails can send an HTTP request to that API directly. Most Ruby developers use a gem to handle the request and turn the response into a Ruby object.

A **software development kit (SDK)** is a set of tools for working with an API. In this comparison, the provider SDK is OpenAI’s official Ruby client. Its methods follow OpenAI’s endpoints and request options. **RubyLLM** is a Ruby library with its own interface for talking to several providers. When you call `ask`, RubyLLM translates that call for the selected provider. The provider still runs the model. [OpenAI Ruby client](https://github.com/openai/openai-ruby){:target="_blank" rel="noopener"} · [How RubyLLM works](https://rubyllm.com/overview/){:target="_blank" rel="noopener"}

<figure class="post-figure">
  <div class="post-figure-compare">
    <div class="post-figure-step">
      {% include icon.html name="code-2" class="site-icon" %}
      <span class="post-figure-step-label">Via the provider SDK</span>
      <span class="post-figure-step-sub">Rails job → OpenAI Ruby client → OpenAI API</span>
    </div>
    <div class="post-figure-step">
      {% include icon.html name="layers" class="site-icon" %}
      <span class="post-figure-step-label">Via RubyLLM</span>
      <span class="post-figure-step-sub">Rails job → RubyLLM’s OpenAI adapter → OpenAI API</span>
    </div>
  </div>
  <figcaption class="post-figure-caption">Two routes from the same Rails job to the same model. In both cases, Rails receives a draft for an editor to review.</figcaption>
</figure>

With that distinction in place, we can ask two separate questions. How much application code does each route need? And does the draft preserve the details our readers depend on?

##### Give both clients the same job

Take this little changelog. The third line is the one I’d watch most closely. A customer who relies on the old export column needs to see it even if the rest of the release notes are beautifully written.

```ruby
changelog = <<~CHANGES
  Add CSV export to the reports page.
  Fix duplicate rows when a report spans midnight.
  Rename the exported column account to account_id. This breaks existing imports.
CHANGES

prompt = <<~PROMPT
  Write release notes for a customer using only the changes below.
  Use Added, Fixed, and Breaking changes as headings.
  Keep column names exactly as written.

  #{changelog}
PROMPT
model = ENV.fetch("RELEASE_NOTES_MODEL")
```

Choose an OpenAI text model supported by both clients and use the same model ID in both runs. Keep the changelog and prompt fixed too. Otherwise you can spend an afternoon comparing two models and come away with a strong opinion about two Ruby gems.

##### First pass with the official OpenAI Ruby SDK

With the `openai` gem installed and `OPENAI_API_KEY` in the server environment, the call can live in a plain Ruby object. Here’s the part that actually varies between the two implementations. [Official OpenAI Ruby SDK](https://github.com/openai/openai-ruby){:target="_blank" rel="noopener"}

```ruby
client = OpenAI::Client.new(api_key: ENV.fetch("OPENAI_API_KEY"))
completion = client.chat.completions.create(
  model: model,
  messages: [{ role: :user, content: prompt }]
)
draft = completion.choices.first.message.content
```

The response object mirrors the provider’s endpoint. When you look up a request option, the vocabulary in the provider documentation lines up with the code in front of you. For a small feature committed to one provider, that’s a good reason to keep this version.

##### The same call with RubyLLM 2.0

Configure the `ruby_llm` gem once in a Rails initializer. The release-note job can then ask for a fresh chat on each run. [RubyLLM configuration](https://rubyllm.com/configuration/){:target="_blank" rel="noopener"}

```ruby
# config/initializers/ruby_llm.rb
RubyLLM.configure do |config|
  config.openai_api_key = ENV.fetch("OPENAI_API_KEY")
end

# Inside the job, using the same model and prompt as above
draft = RubyLLM.chat(model: model).ask(prompt).content
```

What interests me in 2.0 is what happens *after* that line. Suppose the next request is “let the editor attach a changelog file and ask for a revision.” The Rails integration can persist chats and messages in Active Record, handle attachments through Active Storage, and stream updates with Hotwire. Those facilities are available when the feature needs them. An application using the provider SDK can build the same experience and choose its own persistence model. [RubyLLM 2.0 release notes](https://rubyllm.com/whats-new-in-2-0/){:target="_blank" rel="noopener"} · [Rails integration](https://rubyllm.com/guides/rails){:target="_blank" rel="noopener"}

##### What research suggests testing

The most expensive mistake in a release note might be one missing line. In *Lost in the Middle*, Liu and colleagues moved relevant information to different positions in long inputs. On their retrieval and question-answering tasks, several models did better when the information was near the beginning or end. Their study didn’t compare Ruby clients. It gives us a useful variation to try with **either** client: bury the breaking change halfway through a realistic changelog. [Read the study in Transactions of the ACL](https://aclanthology.org/2024.tacl-1.9/){:target="_blank" rel="noopener"}

There’s another useful distinction in *SummEval*. The researchers compared automated metrics with human judgments of news summaries, including whether a summary was fluent and whether it stayed consistent with its source. A release note can pass the first test and fail the second. “We renamed `account_id` to `account`” reads perfectly well, but tells every customer to migrate in the wrong direction. [SummEval paper and evaluation methodology](https://aclanthology.org/2021.tacl-1.24/){:target="_blank" rel="noopener"}

To try this on your own Rails app:

1. Create three copies of a representative changelog. Move the same breaking change to the start, middle, and end.
2. Run each through both clients with the same model, prompt, and supported generation settings. Record the model ID so someone can repeat the comparison.
3. Mark each draft for **coverage** (did the rename appear?) and **accuracy** (were the old and new names in the right order?). Record latency and token usage separately. One fast answer is too little evidence to pick a library.

##### The acceptance test belongs to the app

Both calls can return a fluent answer that says “Improved CSV exports” and quietly drops the breaking change. An HTTP success or a valid JSON object would still leave the editor with the wrong draft. For this fixture, I’d have a Rails test flag the omission before showing the draft for approval.

```ruby
assert_includes draft, "Breaking changes"
assert_match(/\baccount\b/, draft)
assert_match(/\baccount_id\b/, draft)
```

These assertions check for the two distinct names. A human can still spot an error they miss, such as the model reversing the direction of the rename. Use a fixed response in the ordinary job test, including an empty response to exercise the failure path. Run the real changelog separately when evaluating a new prompt or model. That keeps CI predictable and still gives you evidence about output quality.

##### Where I’d draw the line

For a single provider and a single draft, I’d start with the official SDK. I’d keep the return value at the application boundary simple: draft text that the job validates and stores. If the team already needs multiple providers, saved conversations, or streamed revisions, I’d try the RubyLLM version first. I’d still run the same changelog against every candidate model. A shared Ruby method makes switching easier; the missing breaking change tells you whether switching was a good idea. [RubyLLM’s SDK comparison](https://rubyllm.com/compare/official-sdks/){:target="_blank" rel="noopener"}
