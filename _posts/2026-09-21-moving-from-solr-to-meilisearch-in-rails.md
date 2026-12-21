---
layout: post
title: Moving from Solr to Meilisearch in Rails
subtitle: Why I switched search engines, what changed in the Rails app, and how I’d test the migration.
animated_cover: true
tags: [Rails, Ruby, Data]
cover: /assets/images/blog/solr-to-meilisearch.jpg
---

I replaced Sunspot and Solr with Meilisearch on a Rails billing application. Faster queries were one reason to make the move. I also wanted search to respect the caller’s permissions and to give us a way to rebuild the index when it fell out of sync. Those requirements shaped more of the work than the search box itself.

I’ll use a product documentation portal to walk through the decision. Imagine a support engineer searching for **webhook retries** during a customer call. The portal has a current reference guide, an older guide for API v1, and release notes that mention retries in passing. Returning all three in 20 milliseconds would still be a poor result if the engineer opened the wrong guide. That’s the kind of query I’d use to evaluate a replacement.

##### What Solr was doing for Rails

Sunspot is the Ruby integration. Solr is the search server behind it. A Sunspot model declares which fields contain full text and which should support exact filters. Rails sends the query to Solr and uses the matching IDs to load records. Meilisearch occupies the same place in the architecture. The database still owns the articles, and either index can be rebuilt from it. [Sunspot’s Rails examples](https://github.com/sunspot/sunspot){:target="_blank" rel="noopener"}

##### What Meilisearch does with a Rails record

On the write side, Meilisearch sees a document. For the portal, article 42 might look like this:

```json
{
  "id": 42,
  "title": "Webhook retries",
  "body": "How long we retry a delivery and when we stop.",
  "api_version": 2
}
```

The ID ties the document back to its database row. If an editor renames the guide, indexing it again with ID 42 updates the same document. Meilisearch processes that write as a task. Between the database commit and the task finishing, a search can still match the old title.

On the read side, Rails sends the search text and the version filter together. Meilisearch considers matching documents within that version and applies its ranking rules in order. Typo tolerance can help a query like `webhok retries` find the guide. The version filter still excludes the v1 edition, however well its title matches. The Rails integration uses the IDs in the hits to return Active Record objects in result order. [Meilisearch Rails integration](https://github.com/meilisearch/meilisearch-rails){:target="_blank" rel="noopener"}

##### How the two engines answer the same query

| Decision | Solr with Sunspot | Meilisearch with Rails |
| --- | --- | --- |
| Prefer a title match | Boost the title field in the full-text query. Solr’s eDisMax parser also supports phrase and proximity boosts. | Put the title before the body in the searchable attributes. Attribute priority is one step in the ranking rules. |
| Limit results to API v2 | Declare a version field for filtering and constrain it in the query. | Declare the version as filterable and pass a filter with the search. |
| Explain a surprising first result | Inspect the parsed query, field boosts, and score explanation. | Inspect the ranking score details to see which rule separated the two hits. |

That first row is where I’d spend time before committing to a switch. A Solr title boost of 3 has no equivalent Meilisearch setting of 3. If a product depends on carefully tuned phrase boosts, those queries deserve an early trial. For a portal where the main requirements are a relevant title, the right version, and a predictable set of filters, the Meilisearch configuration is short enough to review alongside the Rails model. [Solr’s eDisMax parser](https://solr.apache.org/guide/solr/latest/query-guide/edismax-query-parser.html){:target="_blank" rel="noopener"} · [Meilisearch ranking rules](https://www.meilisearch.com/docs/learn/relevancy/ranking_rules){:target="_blank" rel="noopener"}

##### One query, before and after

Here’s the Sunspot version for a portal of public articles. The model has full-text fields for title and body, plus an integer field for the API version.

```ruby
Sunspot.search(Article) do
  fulltext "webhook retries" do
    boost_fields title: 3.0
  end
  with(:api_version, 2)
end.results
```

The equivalent Meilisearch read is one line. I use the explicit `ms_search` name while Sunspot is still loaded so there’s no ambiguity about which engine answered.

```ruby
Article.ms_search("webhook retries", filter: "api_version = 2")
```

##### How I’d wire background indexing into Rails

On the billing app, I moved indexing into the background. Here’s a small implementation of that approach for the documentation portal. It assumes a running Meilisearch instance, the `meilisearch-rails` gem, and an Active Job worker configured to consume the `search_index` queue.

```ruby
# config/initializers/meilisearch.rb
Meilisearch::Rails.configuration = {
  meilisearch_url: ENV.fetch("MEILISEARCH_HOST"),
  meilisearch_api_key: ENV.fetch("MEILISEARCH_API_KEY")
}

# app/models/article.rb
class Article < ApplicationRecord
  include Meilisearch::Rails

  meilisearch auto_index: false, auto_remove: false do
    attribute :title, :body, :api_version
    searchable_attributes [:title, :body]
    filterable_attributes [:api_version]
  end

  after_commit :queue_search_update, on: [:create, :update, :destroy]

  private

  def queue_search_update
    SyncArticleSearchJob.perform_later(id)
  end
end

# app/jobs/sync_article_search_job.rb
class SyncArticleSearchJob < ApplicationJob
  queue_as :search_index

  def perform(article_id)
    article = Article.find_by(id: article_id)

    if article
      article.ms_index!
    else
      Article.ms_index.delete_document(article_id)
    end
  end
end
```

The callback runs after commit so a rolled-back edit never queues an update. I’ve disabled the gem’s automatic callbacks because this job owns both writes and removals. Passing the ID also handles an easy-to-miss case: an editor can delete an article while its update job is still waiting. When the worker picks up that job, it can remove document 42 without trying to deserialize a deleted Rails object. [Rails integration background jobs](https://github.com/meilisearch/meilisearch-rails#queues--background-jobs){:target="_blank" rel="noopener"}

For existing articles, run `bin/rails runner 'Article.ms_reindex!'` to populate the index. Then try a full round trip with a disposable guide: create it, search for its title, move it from v2 to v1, and finally delete it. After each edit, let the worker drain and check that the Meilisearch task succeeded. The guide should first appear in v2, then only in v1, then disappear from both. If multiple workers can write the same ID concurrently, serialize those writes per ID or reconcile the index with the database before cutover.

##### Three challenges worth testing before cutover

**1. A plausible result can still be wrong.** Put three articles in a test index: the v2 *Webhook retries* guide, its v1 predecessor, and the v2 *Release notes* with a paragraph about webhook retries. For a v2 search, the current guide should rank above the release notes and the v1 guide should be absent. Run the same check with `webhok retries`. Record the first few IDs from each engine. Looking only at the number of matches would miss both the ranking mistake and a version mix-up.

**2. A filter in the interface is different from a permission check.** Version is a reader preference in this example. Access was a requirement in the billing application. If the portal later adds private runbooks, Rails should derive the allowed scope from the signed-in user and enforce authorization again when an article is opened. Test what the search response itself reveals, including titles and snippets. An article can leak useful information long before anyone clicks it.

**3. A successful save doesn’t tell you the index is current.** Rename the v2 guide to *Webhook delivery and retries*. The database may already show the new title while the search service is still processing an update. There are two places to look when that happens: did the Rails indexing job run, and did the corresponding Meilisearch task succeed? A green health endpoint answers a different question. It tells you the service is reachable. [Meilisearch task lifecycle](https://www.meilisearch.com/docs/learn/async/asynchronous_operations){:target="_blank" rel="noopener"}

For a rollout, I’d leave reads on Solr while building the new index, capture edits and deletions during the backfill, then replay those changes using the current database state. Once the indexing tasks finish, compare both engines against the same saved queries and scopes. Keep Solr updated through the rollback window. Otherwise switching reads back after a bad deploy brings back yesterday’s search results.

##### What improved after the move

On the billing application, query response times came down. We also added permission filters, moved indexing into the background, and added health checks and tools to reindex records. Those were changes to our Rails integration. Solr supports filtering too, and switching engines alone would never have supplied the application’s permission rules.

The operational gain is the part I’d look for again. When someone reports that a record is missing, there are now concrete things to check: whether their scope includes it, whether the service is up, and whether indexing completed. If the index needs rebuilding, there’s a tool for that. Faster results matter every time someone searches. A clear recovery path matters the first time the right result disappears.
