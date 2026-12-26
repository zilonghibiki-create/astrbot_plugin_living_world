"""群内呼语识别和有界共识记录，不保存消息正文。"""

import re
from collections import OrderedDict
from threading import Lock

MAX_USERS = 512
MAX_NAMES = 5
_STOP = set("""
你 我 他 她 它 您 你们 我们 他们 她们 大家 各位 各位好 所有人 全体 全体成员
兄弟 兄弟们 哥们 哥们儿 姐妹 姐妹们 兄弟姐妹 大佬 老板 群主 管理 管理员 老哥
朋友 朋友们 小伙伴 伙伴 同学 家伙 这家伙 新进群的 新人 群友 群友们 老师 帅哥 美女
哥哥 姐姐 弟弟 妹妹 小哥 小姐姐 大哥 大姐 老弟 老铁 老大 大神 亲爱 亲爱的 宝贝 宝宝
老公 老婆 爸爸 妈妈 先生 女士 前辈 师傅 师父 同志 机器人 自己 对方 人家 咱们 有人
卧槽 我靠 谢谢 谢啦 多谢 早安 早上好 晚安 晚上好 你好 您好 你好啊 早啊 在吗 在不在
好的 好吧 好的呀 可以 行吧 没事 没有 不是 没错 确实 真的 这个 那个 这样 所以 不过
但是 因为 如果 今天 明天 昨天 刚才 现在 等等 等一下 请问 麻烦 不好意思 对不起 话说
怎么 为什么 什么 啥事 干嘛 来了 收到 笑死 无语 离谱 救命 我去 我说 还有 就是
傻子 笨蛋 白痴 蠢货 垃圾 废物 混蛋 畜生 智障 沙雕 滚开 去死 神经病 脑残
hi hey hello thanks thank you everyone all bro ok lol haha sb nmsl fuck shit http https www
""".split())
_PHRASES = tuple("""
辛苦 没关系 拜托 可以 请问 对不起 不好意思 太强 好耶 牛逼 救命 吃饭 早安 晚安 早上好 晚上好
晚上 明天 今天 真的 确实 大佬 老哥 老弟 老姐 兄弟
""".split())
_NAME = r"(?:[\u4e00-\u9fff]{2,6}?|[A-Za-z0-9]{2,10})"
_VOCATIVE = re.compile(
    rf'^[\s，,、:：!！“「【（(]*({_NAME})'
    r'[”」】）)]*(?=[你您]|[ \t]*[，,、:：](?!/)\s*[^\s，,、:：！？!?。])'
)


def normalized(value: str) -> str:
    return "".join(value.split()).casefold()


def usable(name: str, forbidden: set[str]) -> bool:
    if not isinstance(name, str) or not re.fullmatch(_NAME, name) or name.isdecimal():
        return False
    text = normalized(name)
    return (text not in forbidden and text not in _STOP
            and not text.startswith(_PHRASES) and text[-1] not in "吗嘛呢吧啊呀啦了的么哦哈"
            and not re.search(r"[你您我他她]|^[哈呵嘿嘻啊哦嗯哎唉哇嗷啦]+$|傻[逼比批狗]|煞笔|沙比|妈的|去死|狗东西", text))


class MessageAuthors:
    """每个插件实例独立保存最近的群消息作者，不保存消息正文。"""

    def __init__(self):
        self._authors = OrderedDict()
        self._lock = Lock()

    def remember(self, group, mid, sender):
        if not all((group, mid, sender)) or max(map(len, (group, mid, sender))) > 160:
            return
        with self._lock:
            self._authors[group, mid] = sender
            self._authors.move_to_end((group, mid))
            if len(self._authors) > 1000:
                self._authors.popitem(last=False)

    def resolve(self, group, parts):
        # 只处理首个引用组件，返回新消息链，不修改适配器事件。
        if not isinstance(parts, (list, tuple)) or not 0 < len(parts) <= 100:
            return parts
        first = parts[0]
        if isinstance(first, dict):
            data = first.get("data", first)
            if str(first.get("type", "")).lower() != "reply" or not isinstance(data, dict):
                return parts
            read = data.get
        elif type(first).__name__.lower() == "reply":
            read = lambda field: getattr(first, field, None)
        else:
            return parts
        if read("sender_id") or read("user_id"):
            return parts
        ref = (group, str(read("id") or "").strip())
        with self._lock:
            author = self._authors.get(ref)
            if not author:
                return parts
            self._authors.move_to_end(ref)
        return [{"type": "reply", "sender_id": author}, *parts[1:]]


def extract(parts) -> tuple[str, str] | None:
    """只信结构化目标；引用消息编号不能当作作者编号。"""
    if not isinstance(parts, (list, tuple)) or len(parts) > 100:
        return None
    mention = reply = text = ""
    adjacent = False
    for part in parts:
        if isinstance(part, dict):
            kind = str(part.get("type", "")).lower()
            data = part.get("data", part)
            if not isinstance(data, dict):
                return None
            read = data.get
        else:
            kind = type(part).__name__.lower()
            read = lambda field: getattr(part, field, None)
        if kind in ("atall", "at_all", "mention_all"):
            return None
        if kind == "at":
            if mention:
                return None
            mention = str(read("qq") or read("user_id") or read("target") or read("target_id") or "").strip()
            if mention.casefold() in ("", "all", "everyone", "0", "-1", "全体", "全体成员"):
                return None
            text, adjacent = "", True
        elif kind == "reply":
            if reply or mention or text.strip():
                return None
            reply = str(read("sender_id") or read("user_id") or "").strip()
            if reply.casefold() in ("", "all", "0", "-1"):
                return None
            adjacent = True
        elif kind in ("plain", "text"):
            chunk = read("text")
            if not isinstance(chunk, str) or "@" in chunk or "＠" in chunk:
                return None
            if adjacent or not (mention or reply):
                # 截断时不补字符，避免把占位符误判为正文。
                if len(chunk) > 100 - len(text):
                    text += chunk[:max(0, 100 - len(text))]
                    adjacent = False
                else:
                    text += chunk
        else:
            adjacent = False
            if not (mention or reply):
                text = "#"
    if not (mention or reply) or (mention and reply and mention != reply):
        return None
    match = _VOCATIVE.match(text)
    return (mention or reply, match[1]) if match else None


def record(cache: dict, scope: str, name: str, sender: str, message: str) -> bool:
    """按访问顺序淘汰；每词最多三条证据，已达标后不再累积。"""
    choices = cache.get(scope, {})
    term = normalized(name)
    if not isinstance(choices, dict):
        return False
    entry = choices.get(term, {"name": name, "votes": {}})
    if not isinstance(entry, dict) or not isinstance(entry.get("votes"), dict):
        return False
    votes = entry["votes"]
    if message in votes or len(votes) >= 3 or len(set(votes.values())) >= 2:
        return False
    votes[message] = sender
    choices.pop(term, None)
    choices[term] = entry
    while len(choices) > MAX_NAMES:
        choices.pop(next(iter(choices)))
    cache.pop(scope, None)
    cache[scope] = choices
    while len(cache) > MAX_USERS:
        cache.pop(next(iter(cache)))
    return True


def learned_group_alias(cache: dict, scope: str, forbidden: set[str]) -> str:
    choices = cache.get(scope)
    if not isinstance(choices, dict):
        return ""
    cache[scope] = cache.pop(scope)
    for entry in reversed(choices.values()):
        if not isinstance(entry, dict) or not usable(entry.get("name"), forbidden):
            continue
        votes = entry.get("votes")
        if isinstance(votes, dict) and all(isinstance(v, str) and v for v in votes.values()):
            if len(votes) >= 3 or len(set(votes.values())) >= 2:
                return entry["name"]
    return ""