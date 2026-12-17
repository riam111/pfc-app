import { splitFoodName } from '../domain/search'

/** 食品名。前置きの分類は小さく後ろに出して、本体の名前を読みやすくする。 */
export default function FoodName({ name }: { name: string }) {
  const parts = splitFoodName(name)
  return (
    <span>
      {parts.name}
      {parts.category && <small className="category"> {parts.category}</small>}
    </span>
  )
}
