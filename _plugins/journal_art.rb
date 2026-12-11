# frozen_string_literal: true

require "digest"
require "json"
require "open3"
require "stringio"
require "zlib"

# Publish the same cached PNG wherever a post appears, including tag archives.
class JournalArt < Jekyll::Generator
  def generate(site)
    cache = site.in_source_dir(site.config["cache_dir"], "journal-art")
    directory = "assets/journal/generated"
    renderer = site.in_source_dir("_art", "write.cjs")
    version = Digest::SHA256.file(site.in_source_dir("_art", "voxel.js")).hexdigest
    missing = {}
    seen = {}

    posts = site.posts.docs.reject { |post| post.data.key?("art") }.sort
    return if posts.empty?

    requests = posts.map { |post| [(post.data["art_seed"] || post.data["title"]).to_s, post.data["art_family"]] }
    families = JSON.parse(run_renderer(renderer, requests, "--families"))
    posts.each_with_index do |post, index|
      args = [requests[index].first, families.fetch(index)]
      key = Digest::SHA256.hexdigest(JSON.generate([version, *args]))[0, 20]
      post.data["art"] = "generated/#{key}"
      next if seen[key]

      seen[key] = true
      file = Jekyll::StaticFile.new(site, cache, directory, "#{key}.png")
      site.static_files << file
      missing[file.path] = args unless File.file?(file.path)
    end
    return if missing.empty?

    FileUtils.mkdir_p(File.join(cache, directory))
    stream = StringIO.new(run_renderer(renderer, missing.values))
    missing.each_key { |path| File.binwrite(path, read_png(stream)) }
  end

  private

  def run_renderer(renderer, requests, *flags)
    output, error, status = Open3.capture3("node", renderer, *flags, stdin_data: JSON.generate(requests), binmode: true)
    raise Jekyll::Errors::FatalException, "Journal illustration failed: #{error}" unless status.success?

    output
  end

  # PNG filter 0 (unfiltered rows) keeps this independent of npm and image converters.
  def read_png(stream)
    header = stream.read(8)
    width, height = header.unpack("NN")
    rows = Array.new(height) { "\0".b + stream.read(width * 4) }.join
    "\x89PNG\r\n\x1a\n".b + chunk("IHDR", header + [8, 6, 0, 0, 0].pack("C*")) +
      chunk("IDAT", Zlib.deflate(rows)) + chunk("IEND", "")
  end

  def chunk(type, data)
    [data.bytesize].pack("N") + type + data + [Zlib.crc32(type + data)].pack("N")
  end
end
