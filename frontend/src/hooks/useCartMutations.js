import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  addToCartRequest,
  updateCartRequest,
  deleteCartItemRequest,
  clearCartRequest,
} from '../services/api.js';

const cartQueryKey = ['cart'];

const ensureCartShape = (cart) => ({ items: [], total: 0, ...cart });

const cloneItems = (cart) => ensureCartShape(cart).items.map((item) => ({ ...item }));

const computeCartTotals = (items) => ({
  items,
  total: Number(items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)),
});

const withCartUpdate = (cart, updater) => {
  const cloned = cloneItems(cart);
  const updatedItems = updater(cloned) ?? cloned;
  return computeCartTotals(updatedItems);
};

export const useCartMutations = () => {
  const queryClient = useQueryClient();

  const optimisticMutate = async (updater, variables) => {
    await queryClient.cancelQueries({ queryKey: cartQueryKey });
    const previousCart = queryClient.getQueryData(cartQueryKey);
    const optimisticCart = withCartUpdate(previousCart, (items) => updater(items, variables));
    queryClient.setQueryData(cartQueryKey, optimisticCart);
    return { previousCart };
  };

  const addToCart = useMutation({
    mutationFn: addToCartRequest,
    onMutate: (variables) =>
      optimisticMutate((items, { productId, quantity, product }) => {
        if (!productId) return items;
        const nextItems = items.length ? items : [];
        const targetIndex = nextItems.findIndex((item) => item.id === productId);
        if (targetIndex >= 0) {
          const target = nextItems[targetIndex];
          const nextQuantity = Math.min(
            target.quantity + quantity,
            product?.stock ?? target.quantity + quantity,
          );
          target.quantity = nextQuantity;
          target.subtotal = Number((target.price * target.quantity).toFixed(2));
          target.stock = product?.stock ?? target.stock;
        } else if (product) {
          nextItems.push({
            id: productId,
            name: product.name,
            price: Number(product.price),
            quantity,
            subtotal: Number((Number(product.price) * quantity).toFixed(2)),
            image: product.image ?? null,
            stock: product.stock,
          });
        }
        return nextItems;
      }, variables),
    onError: (_err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(cartQueryKey, context.previousCart);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: cartQueryKey }),
  });

  const updateCartItem = useMutation({
    mutationFn: updateCartRequest,
    onMutate: (variables) =>
      optimisticMutate((items, { productId, quantity }) => {
        const filtered = items.filter((item) => item.id !== productId);
        if (quantity > 0) {
          const existing = items.find((item) => item.id === productId);
          if (existing) {
            filtered.push({
              ...existing,
              quantity,
              subtotal: Number((existing.price * quantity).toFixed(2)),
            });
          }
        }
        return filtered;
      }, variables),
    onError: (_err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(cartQueryKey, context.previousCart);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: cartQueryKey }),
  });

  const removeFromCart = useMutation({
    mutationFn: ({ productId }) => deleteCartItemRequest(productId),
    onMutate: (variables) =>
      optimisticMutate((items, { productId }) => items.filter((item) => item.id !== productId), variables),
    onError: (_err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(cartQueryKey, context.previousCart);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: cartQueryKey }),
  });

  const clearCart = useMutation({
    mutationFn: clearCartRequest,
    onMutate: () =>
      optimisticMutate(() => [], {}),
    onError: (_err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(cartQueryKey, context.previousCart);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: cartQueryKey }),
  });

  return { addToCart, updateCartItem, removeFromCart, clearCart };
};
