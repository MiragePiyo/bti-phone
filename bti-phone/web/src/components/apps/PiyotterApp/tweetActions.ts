import { fetchNui } from "../../../utils/fetchNui";

// 各Viewで重複しがちな「いいね/削除」のNUI呼び出しをまとめた薄いヘルパー。
// 楽観的更新やローカルstateの反映は呼び出し側(各View)がそれぞれの表示ロジックに合わせて行う。

export async function toggleTweetLike(
  tweetId: number,
): Promise<{ liked: boolean; likeCount: number } | null> {
  try {
    const res = await fetchNui<{
      success: boolean;
      result?: { liked: boolean; likeCount: number };
    }>("toggleLike", { tweetId });
    return res.success && res.result ? res.result : null;
  } catch (e) {
    console.error("Failed to toggle like:", e);
    return null;
  }
}

export async function toggleTweetRetweet(
  tweetId: number,
): Promise<{ retweeted: boolean; retweetCount: number } | null> {
  try {
    const res = await fetchNui<{
      success: boolean;
      result?: { retweeted: boolean; retweetCount: number };
    }>("toggleRetweet", { tweetId });
    return res.success && res.result ? res.result : null;
  } catch (e) {
    console.error("Failed to toggle retweet:", e);
    return null;
  }
}

export async function deleteTweetById(tweetId: number): Promise<boolean> {
  try {
    const res = await fetchNui<{ success: boolean }>("deleteTweet", { tweetId });
    return !!res.success;
  } catch (e) {
    console.error("Failed to delete tweet:", e);
    return false;
  }
}
