import { Link } from "react-router"
import { EmptyState } from "@/components/swing-arc"
import { Button } from "@/components/ui/button"

const home = (
  <Button asChild>
    <Link to="/">ホームへ戻る</Link>
  </Button>
)
export const NotFoundPage = () => (
  <EmptyState title="ページが見つかりません" action={home}>
    アドレスが変わったか、削除された可能性があります。
  </EmptyState>
)
export const ErrorPage = () => (
  <EmptyState title="画面を表示できませんでした" action={<Button onClick={() => location.reload()}>もう一度読み込む</Button>}>
    読み込み直しても直らないときは、時間をおいてお試しください。保存した記録は残っています。
  </EmptyState>
)
