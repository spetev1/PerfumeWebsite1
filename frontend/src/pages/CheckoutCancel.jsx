import { Link } from "react-router-dom";

export default function CheckoutCancel() {
  return (
    <div className="max-w-md mx-auto bg-white p-6 rounded-2xl shadow">
      <h2 className="text-xl font-semibold mb-2">Плащането е прекъснато</h2>
      <p className="mb-4">Можете да опитате отново или да изберете друг метод.</p>
      <Link className="px-4 py-2 border rounded-xl" to="/checkout">Назад към поръчката</Link>
    </div>
  );
}
