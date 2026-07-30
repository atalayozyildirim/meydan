import Link from "next/link";

export type FeedQuoteCardData = {
  postId?: string;
  authorName?: string;
  text?: string;
  imageUrl?: string;
};

export function FeedQuoteCard({
  quote,
  className = "",
  onRemove,
}: {
  quote: FeedQuoteCardData;
  className?: string;
  onRemove?: () => void;
}) {
  const content = (
    <>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label="Alıntıyı kaldır">
          ×
        </button>
      )}
      <strong>{quote.authorName || "Meydan"}</strong>
      <p>{quote.text || "Medya paylaşımı"}</p>
      {quote.imageUrl && <img src={quote.imageUrl} alt="Alıntılanan görsel" />}
    </>
  );

  if (quote.postId) {
    return (
      <Link className={`feed-quote-card ${className}`.trim()} href={`/feed/${quote.postId}`}>
        {content}
      </Link>
    );
  }

  return <div className={`feed-quote-card ${className}`.trim()}>{content}</div>;
}

export function splitLegacyInlineQuote(text: string) {
  const match = text.match(/^>\s*([^:\n]{1,80}):\s*(.+?)(?:\n|$)([\s\S]*)$/);
  if (!match) return { text };
  return {
    quote: {
      authorName: match[1]?.trim(),
      text: match[2]?.trim(),
    },
    text: match[3]?.trimStart() ?? "",
  };
}
