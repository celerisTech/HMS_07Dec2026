const { PrismaClient } = require('../node_modules/prisma-client-custom');
const prisma = new PrismaClient();

async function main() {
  console.log('Resetting negative stock in database to 0...');
  const resItems = await prisma.$executeRawUnsafe('UPDATE billing_items SET current_stock = 0 WHERE current_stock < 0');
  console.log('Updated billing_items count:', resItems);

  const resBranch = await prisma.$executeRawUnsafe('UPDATE billing_branch_stock SET current_stock = 0 WHERE current_stock < 0');
  console.log('Updated billing_branch_stock count:', resBranch);

  const resBatch = await prisma.$executeRawUnsafe('UPDATE billing_item_batches SET current_stock = 0 WHERE current_stock < 0');
  console.log('Updated billing_item_batches count:', resBatch);

  const items = await prisma.$queryRawUnsafe('SELECT id, item_code, item_name, current_stock FROM billing_items WHERE id = 3');
  console.log('Augmentin in billing_items:', items);

  const branch = await prisma.$queryRawUnsafe('SELECT * FROM billing_branch_stock WHERE item_id = 3');
  console.log('Augmentin in billing_branch_stock:', branch);
}

main().catch(console.error).finally(() => prisma.$disconnect());
