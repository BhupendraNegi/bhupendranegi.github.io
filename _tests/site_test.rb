require "fileutils"
require "jekyll"
require "json"
require "minitest/autorun"
require "nokogiri"
require "pdf/reader"
require "tmpdir"
require "uri"

class SiteTest < Minitest::Test
  def self.build_site
    @workspace = Dir.mktmpdir("portfolio-tests")
    source = File.join(@workspace, "source")
    destination = File.join(@workspace, "site")
    FileUtils.mkdir_p(source)

    # Use the working tree, including uncommitted edits, without touching the
    # developer's _posts or the preview server's _site.
    files = IO.popen(%w[git ls-files --cached --others --exclude-standard -z], &:read)
    raise "Cannot enumerate the site source" unless $?.success?
    files.split("\0").each do |file|
      next unless File.file?(file)
      target = File.join(source, file)
      FileUtils.mkdir_p(File.dirname(target))
      FileUtils.cp(file, target)
    end

    { "2099-01-01" => "visible-probe", "2099-01-03" => "scheduled-probe" }.each do |date, slug|
      File.write(File.join(source, "_posts", "#{date}-#{slug}.md"),
                 "---\nlayout: post\ntitle: #{slug}\npermalink: /#{slug}/\n---\nTest article.")
    end
    config = Jekyll.configuration("source" => source, "destination" => destination,
                                  "time" => Time.utc(2099, 1, 2, 12))
    Jekyll::Site.new(config).process
    destination
  end

  def self.destination
    @destination ||= build_site
  end

  Minitest.after_run { FileUtils.remove_entry(@workspace) if @workspace }

  def output(path)
    File.join(self.class.destination, path)
  end

  def html(path)
    Nokogiri::HTML5(File.read(output(path)))
  end

  def search_urls
    JSON.parse(File.read(output("search.json"))).map { |doc| doc.fetch("url") }
  end

  def sitemap_paths
    Nokogiri::XML(File.read(output("sitemap.xml"))).xpath("//*[local-name()='loc']").map { |loc| URI(loc.text).path }
  end

  def test_only_due_posts_are_published_and_discoverable
    blog_links = html("blog/index.html").css("a[href]").map { |a| a["href"] }
    feed = Nokogiri::XML(File.read(output("feed.xml")))
    feed_paths = feed.xpath("//*[local-name()='entry']/*[local-name()='link']/@href").map { |url| URI(url.value).path }
    assert_path_exists output("visible-probe/index.html")
    refute_path_exists output("scheduled-probe/index.html")
    [blog_links, search_urls, sitemap_paths, feed_paths].each do |urls|
      assert_includes urls, "/visible-probe/"
      refute_includes urls, "/scheduled-probe/"
    end
  end

  def test_cheatsheet_search_results_point_to_real_sections
    ids = html("cheatsheet/index.html").css("h2[id], h3[id]").map { |h| h["id"] }
    urls = search_urls.grep(%r{\A/cheatsheet/#})
    refute_empty urls
    urls.each { |url| assert_includes ids, url.split("#").last }
  end

  def test_resume_is_unlisted_but_readable_and_downloadable
    page = html("resume/index.html")
    assert_includes page.at_css('meta[name="robots"]')["content"].split(/[,\s]+/), "noindex"
    refute_includes search_urls, "/resume/"
    refute_includes sitemap_paths, "/resume/"
    name = page.at_css(".resume-name").text.strip
    refute_empty name
    pdf_path = page.at_css("a[download]")["href"]
    refute_includes sitemap_paths, pdf_path
    pages = PDF::Reader.new(output(pdf_path)).pages
    refute_empty pages
    assert_includes pages.first.text.split.join(" ").downcase, name.downcase
  end
end
