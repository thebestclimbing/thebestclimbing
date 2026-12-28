-- 자유게시판 사진과 댓글 (리뉴얼 7-5 글 상세, 7-7 글쓰기)
-- 추가만 하는 변경이라 기존(main) 코드가 돌고 있는 상태에서 적용해도 동작이 바뀌지 않는다.

-- 사진: feed_posts.media 와 같은 형태 [{ url, type, thumbnail_url, public_id }]
ALTER TABLE public.free_board_posts
  ADD COLUMN media JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(media) = 'array');

CREATE TABLE public.free_board_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.free_board_posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_free_board_comments_post ON public.free_board_comments(post_id, created_at);
CREATE INDEX idx_free_board_comments_author ON public.free_board_comments(author_id);

ALTER TABLE public.free_board_comments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.free_board_comments FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.free_board_comments TO authenticated;
GRANT ALL ON public.free_board_comments TO service_role;

CREATE POLICY "자유게시판 댓글 읽기" ON public.free_board_comments
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "자유게시판 댓글 작성" ON public.free_board_comments
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = author_id);
CREATE POLICY "자유게시판 댓글 삭제" ON public.free_board_comments
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = author_id);

NOTIFY pgrst, 'reload schema';
